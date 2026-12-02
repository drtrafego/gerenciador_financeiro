import { NextResponse } from 'next/server';
import { unstable_cache } from 'next/cache';
import { ZodError } from 'zod';
import { isValidAgentToken, getAgentActor } from './auth';
import { logAgentCall } from './audit';
import { isRateLimited } from './rateLimit';
import {
  AGENT_CACHE_TAG,
  AGENT_READ_CACHE_TTL_SECONDS,
  CACHEABLE_AGENT_GET_PATHS,
  invalidateAgentReadCache,
  isReadOnlyPollingActor,
  todayBrtIso,
} from './cache';
import { AgentApiError, errorEnvelope } from './errors';
import { getClientIp, isTrustedIp } from '@/lib/security/ipAllowlist';

export type AgentContext<TParams extends Record<string, string> = Record<string, string>> = {
  request: Request;
  actor: string;
  params: TParams;
};

export type AgentHandlerResult = {
  status: number;
  body: unknown;
  resourceType?: string;
  resourceId?: string;
  requestBody?: unknown;
  beforeData?: unknown;
  afterData?: unknown;
  // Resposta que não é JSON (hoje só o download do PDF de contrato). Quando vem
  // preenchida, o wrapper devolve este conteúdo cru em vez de serializar `body`.
  // Tudo o que vem antes (allowlist de IP, Bearer, rate limit) e a linha única de
  // auditoria continuam idênticos: só muda como a resposta é escrita.
  //
  // NUNCA colocar o conteúdo de `rawResponse.body` em requestBody/beforeData/
  // afterData: são gravados como jsonb, e um stream ali quebra o insert.
  rawResponse?: { body: BodyInit; headers: Record<string, string> };
};

type Handler<TParams extends Record<string, string> = Record<string, string>> = (
  ctx: AgentContext<TParams>
) => Promise<AgentHandlerResult>;

type RouteContext<TParams extends Record<string, string>> = {
  params: Promise<TParams>;
};

function zodMessage(err: ZodError): string {
  return err.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join('; ');
}

// Helper central que envolve todo handler de rota da API do agente.
// Faz: medir tempo, validar Bearer, checar rate limit, rodar o handler,
// capturar erro não tratado e gravar exatamente uma linha de auditoria por chamada.
export function withAgentAuth<TParams extends Record<string, string> = Record<string, string>>(
  handler: Handler<TParams>
) {
  return async function routeHandler(request: Request, routeContext: RouteContext<TParams>) {
    const start = Date.now();
    const url = new URL(request.url);
    const endpoint = url.pathname;
    const method = request.method;
    const ip = getClientIp(request);
    const userAgent = request.headers.get('user-agent');

    if (!isTrustedIp(ip)) {
      const status = 403;
      // O actor gravado é a constante 'blocked-ip', NUNCA o header x-agent-actor:
      // o rate limit conta linhas do agent_audit_log por actor, então deixar o
      // chamador externo escolher o actor permitiria encher o balde do actor
      // legítimo e derrubar o agente real com 429.
      const declarado = (request.headers.get('x-agent-actor') ?? '-').slice(0, 64);
      await logAgentCall({
        actor: 'blocked-ip',
        method,
        endpoint,
        statusCode: status,
        success: false,
        errorMessage: `IP não autorizado: ${ip ?? 'desconhecido'} (actor declarado: ${declarado})`,
        ip,
        userAgent,
        durationMs: Date.now() - start,
      });
      // A resposta ao chamador não revela o IP recusado nem a allowlist, esse
      // detalhe fica só no log de auditoria.
      return NextResponse.json(errorEnvelope('FORBIDDEN', 'Origem não autorizada'), { status });
    }

    if (!isValidAgentToken(request.headers.get('authorization'))) {
      const status = 401;
      await logAgentCall({
        actor: 'unknown',
        method,
        endpoint,
        statusCode: status,
        success: false,
        errorMessage: 'Token inválido ou ausente',
        ip,
        userAgent,
        durationMs: Date.now() - start,
      });
      return NextResponse.json(errorEnvelope('UNAUTHORIZED', 'Token inválido ou ausente'), { status });
    }

    const actor = getAgentActor(request);

    if (await isRateLimited(actor)) {
      const status = 429;
      await logAgentCall({
        actor,
        method,
        endpoint,
        statusCode: status,
        success: false,
        errorMessage: 'Limite de chamadas por minuto excedido',
        ip,
        userAgent,
        durationMs: Date.now() - start,
      });
      return NextResponse.json(
        errorEnvelope('RATE_LIMITED', 'Limite de chamadas por minuto excedido'),
        { status }
      );
    }

    const params = routeContext?.params ? await routeContext.params : ({} as TParams);

    try {
      const canUseCache =
        method === 'GET' &&
        CACHEABLE_AGENT_GET_PATHS.has(endpoint) &&
        !url.searchParams.has('fresh');

      let cacheHit = false;
      let result: AgentHandlerResult;

      if (canUseCache) {
        cacheHit = true;
        const urlHref = url.href;
        const cachedRunner = unstable_cache(
          async (href: string) => {
            cacheHit = false;
            // Cria Request padrão fora do escopo rastreado do Next.js para que
            // `request.url` não dispare erro de dado dinâmico dentro de unstable_cache.
            const staticReq = new Request(href, { method: 'GET' });
            const fresh = await handler({ request: staticReq, actor, params });
            if (fresh.rawResponse) {
              throw new Error('rawResponse não suportado em cache de leitura');
            }
            return {
              status: fresh.status,
              body: fresh.body,
              resourceType: fresh.resourceType,
              resourceId: fresh.resourceId,
            };
          },
          ['agent-api-v1', endpoint, url.search, todayBrtIso()],
          {
            revalidate: AGENT_READ_CACHE_TTL_SECONDS,
            tags: [AGENT_CACHE_TAG],
          }
        );
        result = await cachedRunner(urlHref);
      } else {
        result = await handler({ request, actor, params });
      }

      if (method !== 'GET' && result.status < 400) {
        invalidateAgentReadCache();
      }

      // Leituras atendidas do cache ou vindas de polling readonly não gravam em
      // agent_audit_log para não acordar o Neon nem inflar a tabela com polling.
      const skipAudit =
        method === 'GET' &&
        result.status < 400 &&
        (cacheHit || isReadOnlyPollingActor(actor));

      if (!skipAudit) {
        await logAgentCall({
          actor,
          method,
          endpoint,
          resourceType: result.resourceType,
          resourceId: result.resourceId,
          requestBody: result.requestBody,
          beforeData: result.beforeData,
          afterData: result.afterData,
          statusCode: result.status,
          success: result.status < 400,
          ip,
          userAgent,
          durationMs: Date.now() - start,
        });
      }
      if (result.rawResponse) {
        return new NextResponse(result.rawResponse.body, {
          status: result.status,
          headers: result.rawResponse.headers,
        });
      }
      return NextResponse.json(result.body, {
        status: result.status,
        headers: canUseCache ? { 'X-Agent-Cache': cacheHit ? 'HIT' : 'MISS' } : undefined,
      });
    } catch (err) {
      if (err instanceof AgentApiError) {
        await logAgentCall({
          actor,
          method,
          endpoint,
          statusCode: err.status,
          success: false,
          errorMessage: err.message,
          ip,
          userAgent,
          durationMs: Date.now() - start,
        });
        return NextResponse.json(errorEnvelope(err.code, err.message), { status: err.status });
      }

      if (err instanceof ZodError) {
        const message = zodMessage(err);
        await logAgentCall({
          actor,
          method,
          endpoint,
          statusCode: 400,
          success: false,
          errorMessage: message,
          ip,
          userAgent,
          durationMs: Date.now() - start,
        });
        return NextResponse.json(errorEnvelope('VALIDATION_ERROR', message), { status: 400 });
      }

      // request.json() com corpo malformado (JSON quebrado ou vazio) lança
      // SyntaxError: é erro de requisição do chamador (400), não falha do servidor.
      if (err instanceof SyntaxError) {
        const message = 'Body inválido: JSON malformado';
        await logAgentCall({
          actor,
          method,
          endpoint,
          statusCode: 400,
          success: false,
          errorMessage: message,
          ip,
          userAgent,
          durationMs: Date.now() - start,
        });
        return NextResponse.json(errorEnvelope('VALIDATION_ERROR', message), { status: 400 });
      }

      // Erro inesperado: nunca vaza stack trace nem connection string na resposta,
      // só no log do servidor e no campo errorMessage do audit log.
      console.error(`[agent-api] erro não tratado em ${method} ${endpoint}:`, err);
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      await logAgentCall({
        actor,
        method,
        endpoint,
        statusCode: 500,
        success: false,
        errorMessage: message,
        ip,
        userAgent,
        durationMs: Date.now() - start,
      });
      return NextResponse.json(errorEnvelope('INTERNAL_ERROR', 'Erro interno do servidor'), { status: 500 });
    }
  };
}
