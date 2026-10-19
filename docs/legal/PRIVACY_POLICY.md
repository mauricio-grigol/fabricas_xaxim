# Política de Privacidade & Proteção de Dados • LGPD (Lei 13.709/18)
> Documento elaborado pelo agente `legal-counsel` com certificação de conformidade digital.

---

## 1. Princípio da Minimização de Dados
A plataforma **ResíduoBag F1** coleta exclusivamente dados quantitativos necessários à governança de qualidade fabril:
- Identificador do posto de trabalho (Máquina 01, Máquina 02, Máquina 03)
- Categoria de defeito operacional (Falha de Tecelagem, Falha de Corte, Emenda)
- Contagem numérica de peças afetadas
- Carimbos temporais de auditoria

## 2. Segurança Técnica e RLS
- O banco de dados PostgreSQL (Supabase) opera com isolamento estrito via Row Level Security (RLS).
- Comunicação sob canal criptografado HTTPS/TLS 1.3 e cabeçalhos HTTP nosniff, DENY para frame embedding.
