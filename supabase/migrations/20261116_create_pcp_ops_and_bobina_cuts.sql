-- Migracao: Estrutura PCP (Ordens de Producao) + Apontamento de Pecas Cortadas por Bobina
-- Branch: dev (executar no Supabase apenas quando promover para producao)

-- 1. Reativar e padronizar nomenclatura das 3 maquinas de corte de corpo (CB-01, CB-02, CB-03)
INSERT INTO public.machines (id, name, code, description, is_active)
VALUES
    ('m1', 'Máquina 01', 'CB-01', 'Corte de Big-Bag Automática CB-01', true),
    ('m2', 'Máquina 02', 'CB-02', 'Corte de Big-Bag Automática CB-02', true),
    ('m3', 'Máquina 03', 'CB-03', 'Corte de Big-Bag Automática CB-03', true)
ON CONFLICT (id) DO UPDATE SET
    code = EXCLUDED.code,
    description = EXCLUDED.description,
    is_active = true;

-- 2. Tabela de Ordens de Producao importadas da planilha FGR_095 do PCP
CREATE TABLE IF NOT EXISTS public.ordens_producao (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    machine_id TEXT NOT NULL REFERENCES public.machines(id) ON DELETE RESTRICT,
    data_programacao DATE NOT NULL DEFAULT CURRENT_DATE,
    ordem_sequencial INTEGER NOT NULL DEFAULT 1,
    numero_op TEXT NOT NULL,
    data_envio TEXT,
    fabrica TEXT,
    cliente TEXT,
    codigo_componente TEXT,
    componente_raw TEXT,
    impressao TEXT,
    codigo_tecido TEXT,
    tecido_descricao TEXT,
    codigo_liberado TEXT,
    observacao TEXT,
    comprimento_cm NUMERIC(10,2),
    largura_cm NUMERIC(10,2),
    gramatura_gm2 NUMERIC(10,2),
    tipo_tecido TEXT CHECK (tipo_tecido IN ('TUBULAR', 'PLANO') OR tipo_tecido IS NULL),
    peso_teorico_unitario_g NUMERIC(10,2),
    peso_teorico_total_kg NUMERIC(12,2),
    quantidade_programada INTEGER NOT NULL CHECK (quantidade_programada > 0),
    quantidade_cortada INTEGER NOT NULL DEFAULT 0 CHECK (quantidade_cortada >= 0),
    status_op TEXT NOT NULL DEFAULT 'aguardando' CHECK (status_op IN ('aguardando', 'em_producao', 'concluida')),
    started_at TIMESTAMPTZ,
    finished_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_ordens_producao_prog_machine_op_comp_envio UNIQUE (machine_id, data_programacao, numero_op, componente_raw, data_envio)
);

CREATE INDEX IF NOT EXISTS idx_ordens_producao_data_prog
    ON public.ordens_producao (data_programacao, machine_id, ordem_sequencial);

CREATE INDEX IF NOT EXISTS idx_ordens_producao_machine_status_seq
    ON public.ordens_producao (machine_id, status_op, ordem_sequencial);

CREATE INDEX IF NOT EXISTS idx_ordens_producao_numero_op
    ON public.ordens_producao (numero_op);

-- 3. Tabela de Apontamento de Pecas Cortadas e Defeitos por Bobina dentro da OP
CREATE TABLE IF NOT EXISTS public.op_bobinas_cortadas (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    op_id UUID NOT NULL REFERENCES public.ordens_producao(id) ON DELETE CASCADE,
    machine_id TEXT NOT NULL REFERENCES public.machines(id) ON DELETE RESTRICT,
    bobina_numero VARCHAR(32) NOT NULL,
    quantidade_pecas_cortadas INTEGER NOT NULL CHECK (quantidade_pecas_cortadas >= 0),
    falha_tecelagem INTEGER NOT NULL DEFAULT 0 CHECK (falha_tecelagem >= 0),
    falha_corte INTEGER NOT NULL DEFAULT 0 CHECK (falha_corte >= 0),
    emenda INTEGER NOT NULL DEFAULT 0 CHECK (emenda >= 0),
    peso_unitario_g NUMERIC(10,2),
    peso_teorico_boas_kg NUMERIC(10,2),
    peso_teorico_residuo_kg NUMERIC(10,2),
    peso_teorico_total_kg NUMERIC(10,2),
    peso_real_bobina_kg NUMERIC(10,2),
    metros_bobina_dw NUMERIC(10,2),
    codigo_tear_dw TEXT,
    diferenca_peso_kg NUMERIC(10,2),
    logged_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 3b. Campo de peso real na tabela espelho do DW (para comparativo em nuvem)
ALTER TABLE public.dw_teares_bobinas
    ADD COLUMN IF NOT EXISTS peso_kg NUMERIC(10,2);

CREATE INDEX IF NOT EXISTS idx_op_bobinas_cortadas_op
    ON public.op_bobinas_cortadas (op_id, logged_at DESC);

CREATE INDEX IF NOT EXISTS idx_op_bobinas_cortadas_machine
    ON public.op_bobinas_cortadas (machine_id, logged_at DESC);

-- 4. Tabela de Registro de Treinamento de Seguranca 3D por Turno e Maquina
CREATE TABLE IF NOT EXISTS public.safety_trainings_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    machine_id TEXT NOT NULL REFERENCES public.machines(id) ON DELETE RESTRICT,
    shift_date DATE NOT NULL,
    shift_id TEXT NOT NULL CHECK (shift_id IN ('T1', 'T2', 'EXT')),
    completed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 5. Habilitar RLS e Politicas de Acesso Operacional
ALTER TABLE public.ordens_producao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.op_bobinas_cortadas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.safety_trainings_log ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'ordens_producao' AND policyname = 'Acesso publico ordens_producao') THEN
        CREATE POLICY "Acesso publico ordens_producao" ON public.ordens_producao FOR ALL USING (true) WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'op_bobinas_cortadas' AND policyname = 'Acesso publico op_bobinas_cortadas') THEN
        CREATE POLICY "Acesso publico op_bobinas_cortadas" ON public.op_bobinas_cortadas FOR ALL USING (true) WITH CHECK (true);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'safety_trainings_log' AND policyname = 'Acesso publico safety_trainings_log') THEN
        CREATE POLICY "Acesso publico safety_trainings_log" ON public.safety_trainings_log FOR ALL USING (true) WITH CHECK (true);
    END IF;
END $$;

-- 6. Ativar Supabase Realtime nas novas tabelas
ALTER PUBLICATION supabase_realtime ADD TABLE public.ordens_producao;
ALTER PUBLICATION supabase_realtime ADD TABLE public.op_bobinas_cortadas;

-- 7. Colunas de Balanco Fechado de Massa (Sobra, Devolucao, Paletes DW e Erro Virtual)
ALTER TABLE public.ordens_producao
    ADD COLUMN IF NOT EXISTS peso_real_paletes_kg NUMERIC(12,2),
    ADD COLUMN IF NOT EXISTS total_paletes_pesados INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS paletes_fonte TEXT;

ALTER TABLE public.op_bobinas_cortadas
    ADD COLUMN IF NOT EXISTS capacidade_pecas_bobina INTEGER,
    ADD COLUMN IF NOT EXISTS metros_consumidos NUMERIC(10,2),
    ADD COLUMN IF NOT EXISTS metros_sobra_esperada NUMERIC(10,2),
    ADD COLUMN IF NOT EXISTS peso_sobra_esperada_kg NUMERIC(10,2),
    ADD COLUMN IF NOT EXISTS teve_sobra BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS peso_real_devolucao_kg NUMERIC(10,2),
    ADD COLUMN IF NOT EXISTS peso_real_consumido_kg NUMERIC(10,2),
    ADD COLUMN IF NOT EXISTS peso_real_liquido_pecas_kg NUMERIC(10,2),
    ADD COLUMN IF NOT EXISTS erro_peso_bobina_kg NUMERIC(10,2),
    ADD COLUMN IF NOT EXISTS erro_peso_bobina_pct NUMERIC(8,2);
