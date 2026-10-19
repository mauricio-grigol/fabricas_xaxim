-- View Analitica Desnormalizada para Conexao Direta com Power BI
-- Projeto: residuoBagF1 / Organizacao F1

CREATE OR REPLACE VIEW public.vw_powerbi_waste_records AS
SELECT
    w.id AS id_registro,
    w.logged_at AS data_hora_registro,
    (w.logged_at AT TIME ZONE 'America/Sao_Paulo')::date AS data,
    to_char(w.logged_at AT TIME ZONE 'America/Sao_Paulo', 'HH24:MI:SS') AS hora,
    to_char(w.logged_at AT TIME ZONE 'America/Sao_Paulo', 'TMDay') AS dia_semana,
    to_char(w.logged_at AT TIME ZONE 'America/Sao_Paulo', 'MM/YYYY') AS mes_ano,
    EXTRACT(YEAR FROM w.logged_at AT TIME ZONE 'America/Sao_Paulo')::integer AS ano,
    EXTRACT(MONTH FROM w.logged_at AT TIME ZONE 'America/Sao_Paulo')::integer AS mes,
    EXTRACT(DAY FROM w.logged_at AT TIME ZONE 'America/Sao_Paulo')::integer AS dia,
    w.machine_id,
    m.name AS maquina_nome,
    m.code AS codigo_maquina,
    w.waste_type,
    CASE 
        WHEN w.waste_type = 'falha_tecelagem' THEN 'Falha de Tecelagem'
        WHEN w.waste_type = 'falha_corte' THEN 'Falha de Corte'
        WHEN w.waste_type = 'emenda' THEN 'Emenda'
        ELSE w.waste_type
    END AS tipo_residuo_rotulo,
    w.quantity AS quantidade_pecas,
    COALESCE(w.notes, '') AS observacoes,
    w.created_at
FROM public.waste_records w
LEFT JOIN public.machines m ON w.machine_id = m.id;

-- Permissao de leitura da view
GRANT SELECT ON public.vw_powerbi_waste_records TO anon, authenticated;
