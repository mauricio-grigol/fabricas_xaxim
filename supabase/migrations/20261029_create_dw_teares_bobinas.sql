-- Migracao: Criar tabela espelho dw_teares_bobinas para sincronizacao do Data Warehouse
CREATE TABLE IF NOT EXISTS public.dw_teares_bobinas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero_bobina VARCHAR(32) NOT NULL,
  codigo_tear VARCHAR(32) NOT NULL,
  empresa_id VARCHAR(16),
  setor_origem VARCHAR(64),
  data_tecelagem TIMESTAMPTZ,
  artigo_tecido VARCHAR(64),
  metros_bobina NUMERIC(10,2),
  operador_tecelao VARCHAR(64),
  synced_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT uq_dw_teares_bobinas_numero UNIQUE (numero_bobina)
);

CREATE INDEX IF NOT EXISTS idx_dw_teares_bobina ON public.dw_teares_bobinas (numero_bobina);
CREATE INDEX IF NOT EXISTS idx_dw_teares_tear ON public.dw_teares_bobinas (codigo_tear);

-- Habilitar RLS
ALTER TABLE public.dw_teares_bobinas ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'dw_teares_bobinas' AND policyname = 'Permitir leitura anon dw_teares_bobinas'
  ) THEN
    CREATE POLICY "Permitir leitura anon dw_teares_bobinas" ON public.dw_teares_bobinas
      FOR SELECT USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'dw_teares_bobinas' AND policyname = 'Permitir escrita anon dw_teares_bobinas'
  ) THEN
    CREATE POLICY "Permitir escrita anon dw_teares_bobinas" ON public.dw_teares_bobinas
      FOR ALL USING (true) WITH CHECK (true);
  END IF;
END $$;
