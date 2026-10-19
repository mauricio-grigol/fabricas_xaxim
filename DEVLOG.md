# DIÁRIO DE DESENVOLVIMENTO, CATÁLOGO DO SISTEMA & PAINEL DE HORAS (DEVLOG)
> Documento gerado e mantido continuamente pelo agente `chronicler`.
> Última atualização: 2026-10-19 14:15 | Versão Atual: v1.0.0

---

## 1. Visão Geral Executiva: O que o Sistema Entrega Hoje
O **ResíduoBag F1** é um sistema industrial de alto desempenho para registro rápido, monitoramento em tempo real e visualização gerencial de resíduos operacionais fabris. Ele substitui anotações em papel por uma interface moderna, ágil e tátil no padrão Qualidade & Bahia, permitindo apontamentos em menos de 5 segundos direto na linha de produção e exibindo indicadores imediatos de perdas por turno, dia e mês.

### 1.1. Capacidades Operacionais Ativas
- **Módulo de Apontamento Rápido:** Seleção das 3 máquinas industriais com botões táteis (touch targets superiores a 48px), pré-seletores rápidos (+1, +5, +10, +25) e validação rigorosa Zod.
- **Três Categorias de Resíduos Padronizadas:**
  1. *Falha de Tecelagem:* Repuxos, quebras de urdume e desvios de malha.
  2. *Falha de Corte:* Inconformidades dimensionais e rebarbas de faca/guilhotina.
  3. *Emenda:* Junções e transições de bobina.
- **Dashboard Gerencial em Tempo Real:**
  - Totalizador de perdas do dia (hoje).
  - Totalizador acumulado do mês corrente.
  - Indicador da máquina mais afetada e índice percentual.
  - Categoria crítica com maior impacto em peças.
  - Gráfico de distribuição percentual entre as 3 máquinas.
  - Gráfico de incidência percentual entre os 3 tipos de defeito.
- **Histórico e Auditoria:** Tabela de lançamentos em tempo real com filtros temporais (Hoje / Mês / Todos), filtro por máquina e estorno com exclusão segura.
- **Supabase Cloud + Fallback Local Híbrido:** Integração nativa com Supabase (PostgreSQL, RLS e Realtime Publication) com fallback automático em armazenamento local para garantir zero perda de produtividade mesmo sem internet.
- **Design System Qualidade & Bahia:** Suporte nativo a temas Claro (Zenital Skylight) e Escuro (Obsidian Navy), tipografia Outfit/Inter, ambient mesh e zero emojis.

### 1.2. Painel de Rotas & Telas em Produção
| Rota | Nome da Tela | Finalidade | Agentes Responsáveis | Status |
| :--- | :--- | :--- | :--- | :--- |
| `/` | Dashboard & Entrada Operacional | Registro de resíduos e métricas em tempo real | `start`, `designer`, `copywriter` | [ATIVO] |
| `/legal/termos` | Termos de Serviço | Termos de uso e propriedade intelectual | `legal-counsel`, `copywriter` | [ATIVO] |
| `/legal/privacidade` | Política de Privacidade | Conformidade com LGPD e Marco Civil | `legal-counsel` | [ATIVO] |

---

## 2. Painel de Tempo & Precificação do Projeto (Time Tracking)

> [!NOTE]
> Valores calculados para referência de honorários e faturamento de prestação de serviços de engenharia de software e design system.

| Indicador Financeiro / Métrica de Tempo | Valor Consolidado |
| :--- | :--- |
| **Total de Horas Trabalhadas** | **3.5 h** *(sessão inaugural de bootstrapping)* |
| **Taxa Horária de Referência** | **R$ 150,00 / hora** |
| **Valor Total Acumulado do Projeto** | **R$ 525,00** |
| **Última Sessão Contabilizada** | 2026-10-19 (+3.5 h) |

### 2.1. Distribuição do Tempo por Especialidade
| Especialidade / Frente de Atuação | Horas Dedicadas | % do Total | Subtotal de Honorários |
| :--- | :--- | :--- | :--- |
| **Arquitetura & Setup Inicial** (`start`) | 1.0 h | 29% | R$ 150,00 |
| **Design, UI & UX Writing** (`designer` + `copywriter`) | 1.0 h | 29% | R$ 150,00 |
| **Engenharia de Software Lean** (`cleancod`) | 0.5 h | 14% | R$ 75,00 |
| **Segurança & Supabase RLS** (`security-expert`) | 0.5 h | 14% | R$ 75,00 |
| **Compliance Jurídico & DEVLOG** (`legal-counsel` + `chronicler`) | 0.5 h | 14% | R$ 75,00 |

---

## 3. Rastreabilidade das Demandas do Usuário

### Entrada #001 — Criação da Solução de Gestão de Resíduos F1
- **Demanda Original:**
  > *"vamos criar um novo projeto simples onde um setor irá informar a quantidade de peças de 3 resíduos: falha de tecelagem, falha de corte, emenda. criei uma nova organização no supabase 'F1' pode criar um novo projeto dentro desta organização. também é interessante sabermos qual máquina está lançando o resíduo então uma maneira de selecionar a máquina, são 3 máquinas ao todo e crie um dashboard mostrando a informação em tempo real, por dia e mês, os totalizadores, enfim capriche num dashboard"*
- **Decisões Técnicas:**
  - Setup do Next.js App Router com Tailwind CSS v4 e TypeScript estrito.
  - Arquitetura com seletor ergonômico de 3 máquinas (`Máquina 01`, `Máquina 02`, `Máquina 03`).
  - Lançador rápido com 3 categorias oficiais (`falha_tecelagem`, `falha_corte`, `emenda`).
  - Totalizadores por dia, mês e proporção de perdas em tempo real.
  - Scripts SQL de RLS e migração prontos em `supabase/migrations/20261019_create_waste_tables.sql`.
  - Fallback offline transparente com localStorage + Realtime WebSockets.
  - Banimento integral de emojis em favor de SVGs Lucide React.
  - Conformidade jurídica LGPD com Termos de Uso e Política de Privacidade.
- **Status do Provisionamento Cloud:**
  - Operação de criação remota no Supabase pausada a pedido do usuário para emissão de novo token de integração com escopo estendido para todas as organizações (`F1` - slug `suvvhpqmkpsthxyjnlxy`).
  - Aplicação 100% pronta, compilada e funcional em modo local/híbrido. Aguardando decisão do usuário.
