-- Suporte a cobrança mensal escalonada nos primeiros meses do contrato.
-- Quando preenchida, armazena uma lista de { month: number, amount: string }
-- (ex: Mês 1, Mês 2, Mês 3). Nos meses seguintes aplica-se fixed_amount.
ALTER TABLE "contracts" ADD COLUMN IF NOT EXISTS "pricing_schedule" jsonb;
