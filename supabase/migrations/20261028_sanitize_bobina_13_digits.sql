-- Migracao: Higienizar registros legados com 13 digitos para o padrao estrito de 12 digitos
-- Descarta o 13º digito verificador da etiqueta de bobinas '1000%'

UPDATE public.waste_records
SET 
  notes = replace(notes, bobina_numero, substring(bobina_numero from 1 for 12)),
  bobina_numero = substring(bobina_numero from 1 for 12)
WHERE length(bobina_numero) = 13 AND bobina_numero LIKE '1000%';
