-- Migracao: Tornar bobina_numero estritamente obrigatorio (NOT NULL e nao vazio)
-- Projeto: residuoBagF1

ALTER TABLE public.waste_records 
ALTER COLUMN bobina_numero SET NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'chk_waste_records_bobina_not_empty'
    ) THEN
        ALTER TABLE public.waste_records 
        ADD CONSTRAINT chk_waste_records_bobina_not_empty 
        CHECK (trim(bobina_numero) <> '');
    END IF;
END $$;
