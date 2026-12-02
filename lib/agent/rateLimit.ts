const DEFAULT_LIMIT_PER_MINUTE = 60;
const WINDOW_MS = 60_000;

const globalForRateLimit = globalThis as unknown as {
  __agentRateLimitMap?: Map<string, number[]>;
};

const buckets = globalForRateLimit.__agentRateLimitMap ?? new Map<string, number[]>();
if (!globalForRateLimit.__agentRateLimitMap) {
  globalForRateLimit.__agentRateLimitMap = buckets;
}

// Janela deslizante em memória por ator (sem consultar o Neon a cada chamada:
// consultar agent_audit_log no Postgres em toda requisição mantinha o compute
// do Neon acordado 24/7 durante polling).
export async function isRateLimited(actor: string): Promise<boolean> {
  const limit = Number(process.env.AGENT_RATE_LIMIT_PER_MINUTE ?? DEFAULT_LIMIT_PER_MINUTE);
  if (!Number.isFinite(limit) || limit <= 0) return false;

  const now = Date.now();
  const cutoff = now - WINDOW_MS;
  const recent = (buckets.get(actor) ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= limit) {
    buckets.set(actor, recent);
    return true;
  }

  recent.push(now);
  buckets.set(actor, recent);

  if (buckets.size > 500) {
    for (const [key, list] of buckets.entries()) {
      const alive = list.filter((ts) => ts > cutoff);
      if (alive.length === 0) buckets.delete(key);
      else buckets.set(key, alive);
    }
  }

  return false;
}
