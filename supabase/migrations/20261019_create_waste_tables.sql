-- Migracao SQL: Criacao das tabelas de maquinas e registro de residuos
-- Projeto: residuoBagF1
-- Padrao: Qualidade & Bahia / RLS Hermetico

CREATE TABLE IF NOT EXISTS public.machines (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.waste_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    machine_id TEXT NOT NULL REFERENCES public.machines(id) ON DELETE RESTRICT,
    waste_type TEXT NOT NULL CHECK (waste_type IN ('falha_tecelagem', 'falha_corte', 'emenda')),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    notes TEXT,
    logged_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Indices de alta performance para agregacao temporal e por posto de trabalho
CREATE INDEX IF NOT EXISTS idx_waste_records_logged_at ON public.waste_records (logged_at DESC);
CREATE INDEX IF NOT EXISTS idx_waste_records_machine ON public.waste_records (machine_id);
CREATE INDEX IF NOT EXISTS idx_waste_records_type ON public.waste_records (waste_type);

-- Habilitar RLS nas tabelas
ALTER TABLE public.machines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waste_records ENABLE ROW LEVEL SECURITY;

-- Politicas de acesso para maquinas (leitura publica/anonima)
CREATE POLICY "Leitura de maquinas permitida"
    ON public.machines FOR SELECT
    USING (true);

-- Politicas de acesso para registros de residuos
CREATE POLICY "Leitura de registros de residuos permitida"
    ON public.waste_records FOR SELECT
    USING (true);

CREATE POLICY "Insercao de registros de residuos permitida"
    ON public.waste_records FOR INSERT
    WITH CHECK (quantity > 0);

CREATE POLICY "Exclusao de registros de residuos permitida"
    ON public.waste_records FOR DELETE
    USING (true);

-- Ativar Supabase Realtime para a tabela de residuos
ALTER PUBLICATION supabase_realtime ADD TABLE public.waste_records;

-- Carga inicial das 3 maquinas padrao
INSERT INTO public.machines (id, name, code, description, is_active)
VALUES
    ('m1', 'Máquina 01', 'MQ-01', 'Linha Principal 01', true),
    ('m2', 'Máquina 02', 'MQ-02', 'Linha Principal 02', true),
    ('m3', 'Máquina 03', 'MQ-03', 'Linha Principal 03', true)
ON CONFLICT (id) DO NOTHING;
