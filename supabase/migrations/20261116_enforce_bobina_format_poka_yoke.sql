-- Migracao: Barreira definitiva no Banco de Dados (Poka-Yoke de formato de bobina)
-- Preserva 100% dos registros historicos ja gravados (usa CHECK NOT VALID)
-- e garante que nenhum cliente desatualizado/em cache grave codigos fora do padrao ^1000\d{8}$

-- 1. Funcao trigger de sanitizacao 13->12 digitos + bloqueio estrito
CREATE OR REPLACE FUNCTION public.fn_enforce_bobina_poka_yoke()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    v_raw TEXT;
BEGIN
    v_raw := btrim(COALESCE(NEW.bobina_numero, ''));

    -- Sanitiza etiqueta bruta de 13 digitos iniciando com 1000 (descarta digito verificador)
    IF v_raw ~ '^1000[0-9]{9}$' THEN
        NEW.bobina_numero := substring(v_raw FROM 1 FOR 12);
        IF NEW.notes IS NOT NULL THEN
            NEW.notes := replace(NEW.notes, v_raw, NEW.bobina_numero);
        END IF;
    ELSE
        NEW.bobina_numero := v_raw;
    END IF;

    -- Bloqueio absoluto para qualquer codigo que nao comece por 1000 com 12 digitos
    IF NEW.bobina_numero !~ '^1000[0-9]{8}$' THEN
        RAISE EXCEPTION 'Poka-Yoke DB: Código de bobina inválido (%). Deve iniciar obrigatoriamente por 1000 e conter 12 dígitos numéricos.', NEW.bobina_numero
            USING ERRCODE = 'check_violation';
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_enforce_waste_records_bobina_poka_yoke
    BEFORE INSERT OR UPDATE ON public.waste_records
    FOR EACH ROW
    EXECUTE FUNCTION public.fn_enforce_bobina_poka_yoke();

-- 2. Constraint estrutural no Postgres com NOT VALID (nao falha em dados antigos, bloqueia 100% dos novos)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_waste_records_bobina_format_1000'
    ) THEN
        ALTER TABLE public.waste_records
            ADD CONSTRAINT chk_waste_records_bobina_format_1000
            CHECK (bobina_numero ~ '^1000[0-9]{8}$') NOT VALID;
    END IF;
END $$;

-- 3. Protecao equivalente caso a tabela op_bobinas_cortadas ja exista
DO $$
BEGIN
    IF to_regclass('public.op_bobinas_cortadas') IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1
            FROM pg_constraint
            WHERE conname = 'chk_op_bobinas_cortadas_format_1000'
        ) THEN
            ALTER TABLE public.op_bobinas_cortadas
                ADD CONSTRAINT chk_op_bobinas_cortadas_format_1000
                CHECK (bobina_numero ~ '^1000[0-9]{8}$') NOT VALID;
        END IF;
    END IF;
END $$;
