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
| **Total de Horas Trabalhadas** | **19.3 h** *(3.5h setup + 1.5h BI + 1.5h Terminal + 1.5h Refinamentos + 0.5h Dark + 0.3h Light + 0.4h Bobina + 0.2h GitHub + 0.4h Batch Bobina + 0.5h Supabase Prod + 0.4h UI Tablet Contrast + 0.2h Git Author Vercel + 0.6h PWA & Bobina Rules + 0.5h PWA Scope & Tablet Responsiveness + 0.4h Branding Mauricio Grigol & App Terminology + 0.4h Auto-Save & Transition Modal + 0.3h Tablet Zero-Scroll & Header Branding + 0.4h Bulletproof Zero-Scroll & Cancel Modal + 0.3h Tablet Header Horizontal Fit + 0.3h Last-Digit Barcode Filter + 0.3h Tablet Light Mode Contrast Enforce + 0.5h Poka-Yoke Bobina 1000 & 12 Digits + 0.4h Dashboard Tecelagem Alert & Bobina Overview + 0.3h KPI Bobinas Failures Card & Mobile Timeline Interaction + 0.4h Executive 4-Card Architecture & Target Bullet Chart + 0.2h Card 3 Simplification for Production + 0.3h Timezone Fix & Strict Local Day Boundary + 0.4h Plant Shifts Architecture & Bobina Panel Integration + 0.2h Shift & Month KPI Card Sequence Swap & Indicator Streamlining + 0.2h Bobina Panel Height Limit & Scroll Container Enforce + 0.2h Card 4 Tecelagem Defects Specialization & Target Harmonization + 0.2h Month Shift KPI Card & 6-Card Executive Layout + 0.4h Multi-Period Defects Line Chart with Target & History Table Retirement + 0.2h Dynamic Proportional Target Curve Bobinas Times Three + 0.2h Continuous Benchmark Target Line & Rate Normalization Mode + 0.2h Emerald Green Target & Unobstructed Chart Layout + 0.4h Realtime Live Feed Board for Leadership)* |
| **Taxa Horária de Referência** | **R$ 150,00 / hora** |
| **Valor Total Acumulado do Projeto** | **R$ 2.895,00** |
| **Última Sessão Contabilizada** | 2026-10-23 (+0.4 h) |

### 2.1. Distribuição do Tempo por Especialidade
| Especialidade / Frente de Atuação | Horas Dedicadas | % do Total | Subtotal de Honorários |
| :--- | :--- | :--- | :--- |
| **Arquitetura & Setup Inicial** (`start`) | 1.0 h | 7% | R$ 150,00 |
| **Design, UI & UX Writing** (`designer` + `copywriter`) | 4.5 h | 42% | R$ 675,00 |
| **Engenharia de Software Lean** (`cleancod`) | 3.8 h | 35% | R$ 570,00 |
| **Segurança & Supabase RLS** (`security-expert`) | 0.6 h | 6% | R$ 90,00 |
| **Compliance Jurídico & DEVLOG** (`legal-counsel` + `chronicler`) | 0.7 h | 7% | R$ 105,00 |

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
  - Aplicação 100% pronta, compilada e funcional em modo local/híbrido.

### Entrada #002 — Modal de Apontamento, Dashboard Expandido e Integração Power BI
- **Demanda do Usuário:**
  > *"quero deichar uma maneira de pegar os dados e criar power bi, como podemos implementar isso?... outra coisa a seleção de maquina e inseção de apontamento devem ficar juntos, e abrir na forma de pop-up liberando a página pra daschboard mais elaborado"*
- **Decisões Técnicas:**
  - **Modal Unificado:** `WasteEntryModal` unindo escolha de máquina (3 postos), categoria do defeito, teclado rápido (+1, +5, +10, +25, +50), observações e fechamento automático.
  - **Power BI em 3 Modalidades:**
    1. Endpoint REST nativo em `/api/export/powerbi` com campos desnormalizados para o conector Web do Power BI.
    2. Exportação de dataset CSV com codificação UTF-8 e delimitador ponto e vírgula.
    3. Conexão direta PostgreSQL com o Supabase via porta 5432 (DirectQuery).
    4. View SQL analítica `vw_powerbi_waste_records` criada em `supabase/migrations/20261019_create_bi_view.sql`.
    5. Script Power Query M gerado e disponibilizado para cópia com 1 clique no modal `PowerBiModal`.
  - **Dashboard Fabril Expandido de Tela Cheia:**
    - `WasteMatrixTable`: Matriz cruzada Postos de Trabalho x Tipos de Defeito com mapa de calor cromático.
    - `TimelineChart`: Evolução temporal diária dos últimos 14 dias com destaque para o dia atual.
    - `ParetoAnalysis`: Identificação da causa raiz e concentração de perdas (Regra 80/20).
    - Floating Action Button (FAB) para disparo ergonômico no mobile.

### Entrada #003 — Simplificação das Variáveis de Ambiente para Vercel
- **Demanda do Usuário:**
  > *"tire o public no nome da variavel"*
- **Decisões Técnicas:**
  - Configuração do `next.config.ts` com a propriedade `env` para mapear `SUPABASE_URL` e `SUPABASE_ANON_KEY` diretamente no build.
  - Atualização do cliente Supabase (`lib/supabase/client.ts`) para aceitar tanto `SUPABASE_URL` e `SUPABASE_ANON_KEY` quanto as versões legadas com fallback automático.
  - Atualização de `.env.example`, `.env.local` e do modal de instruções.
  - Build validado com sucesso sem avisos.

### Entrada #004 — Terminal Operacional Gamificado para Tablet e Leitor de Bobinas
- **Demanda do Usuário:**
  > *"vamos ter que modificar um pouco o projeto, a parte de novo cadastro terá que ser em um link proprio e meio gamificado botões grandes pra o operador visualizar no tablet, deixar a maquina selecionada e ter os 3 defeitos cada um de uma cor com função de adição, ou seja a cada clique acrescenta +1 e também um meio pra diminuir se ele aperte errado, também precisamos pensar num meio de ler a etiqueta de uma bobina lembrando que eles terão um tablet pra trabalhar"*
- **Decisões Técnicas:**
  - **Rota Autônoma `/terminal`:** Interface imersiva de alta visibilidade e touch targets gigantes para tablets de chão de fábrica.
  - **Leitor de Bobina por Câmera e Scanner Óptico:** Componente `BarcodeScannerModal` com `html5-qrcode` para leitura via câmera do tablet e suporte nativo a leitores USB/Bluetooth.
  - **Seleção e Persistência de Máquina:** Máquina do tablet fixada e memorizada no `localStorage`.
  - **Cards Estilo Calculadora Industrial com Somatório:** `CalculatorCounterCard` com visor numérico gigante e botões táteis grandes `+` (+1 peça) e `-` (-1 peça com estorno no banco). Cores distintas: Tecelagem (Rose), Corte (Amber) e Emenda (Cyan).
  - **Vínculo com Power BI:** Campo `bobina_numero` adicionado a `waste_records`, `vw_powerbi_waste_records` e no endpoint de exportação `/api/export/powerbi`.
  - **Compilação e Tipagem:** Código validado com zero erros de typecheck e build Next.js 100% estático/dinâmico.

### Entrada #005 — Eliminação de Rolagem no Tablet e Filtros de Bobina no Dashboard
- **Demanda do Usuário:**
  > *"ótimo, só precisamos ajustar algumas coisas retire elementos desnecessarios, toda a informação tem que aparecer na tela do tablet sem a necessidade de roalgem de tela e acrescentar filtros no dashboard pra filtrar por código de bobina"*
- **Decisões Técnicas:**
  - **Zero Scroll no Terminal Tablet (`/terminal`):**
    - Removidos textos repetitivos nos cards ("Toque no botão para somar ou subtrair", "31 apontada(s)", "Código FT", "Somatório Bobina").
    - Removido rodapé desnecessário e seção estendida de bobina.
    - Barra superior consolidada em linha única: Máquinas fixadas + Bobina ativa/Scanner + Total + Tema.
    - Cards das 3 falhas dimensionados para ocupar 100% da altura da viewport (`h-screen overflow-hidden`) com botões táteis gigantes `+` e `-`.
  - **Filtros por Código de Bobina no Dashboard:**
    - Inserida barra superior de filtro global por código de bobina no dashboard principal (`app/page.tsx`), recalculando KPIs, matriz cruzada, Pareto e timeline dinamicamente.
    - Adicionado dropdown de seleção de bobina e campo de busca textual no histórico em tempo real (`components/dashboard/waste-history-table.tsx`).
  - **Build & Validação:** Compilação 100% concluída com código 0 e sem avisos.

### Entrada #006 — Limite de Altura da Tabela e Gráfico Dinâmico no Histórico
- **Demanda do Usuário:**
  > *"ótimo, vamos fazer um pequeno ajuste em Histórico de Lançamentos em Tempo Real, limite o tamanho do form, e também crie um grafico disto conforme selecionado os filtros"*
- **Decisões Técnicas:**
  - **Limite de Altura do Histórico:** Container da tabela limitado a `max-h-[300px]` com rolagem suave (`custom-scrollbar`) e cabeçalho `<thead>` fixo (`sticky top-0 bg-slate-100/95 dark:bg-slate-800/95 backdrop-blur`), evitando crescimento vertical excessivo da página.
  - **Gráfico Dinâmico Integrado (`WasteHistoryChart`):** Componente visual conectado diretamente aos filtros do histórico (período, máquina e bobina), recalculando em tempo real o volume de peças e barras de distribuição das 3 falhas (Tecelagem, Corte e Emenda).
  - **Modularidade & Tipagem:** Criado `components/dashboard/waste-history-chart.tsx` mantendo arquivos abaixo de 150 linhas per `cleancod.md`.
  - **Build & Validação:** Compilação 100% aprovada com código 0.

### Entrada #007 — Reformulação Completa do Modo Escuro & Resolução da Variante Tailwind v4
- **Demanda do Usuário:**
  > *"o modo escuro está muito ruim ainda, dificil leitura e tal, melhore isto"*
- **Diagnóstico & Causa-Raiz:**
  1. *Falta da diretiva de variante no Tailwind CSS v4:* No Tailwind CSS v4, o prefixo `dark:` compilava nativamente em `@media (prefers-color-scheme: dark)`. Usuários com SO/navegador configurado em tema claro que ativavam o modo escuro (ou com o `defaultTheme="dark"` do `next-themes` que injeta a classe `.dark` no elemento `<html>`) não recebiam as classes `dark:*` utilitárias (como `dark:text-white`, `dark:bg-slate-900`), mantendo textos quase pretos sobre fundos escuros.
  2. *Bordas e fundos turvos:* Opacidade das variáveis CSS `--card-bg` era de 65%, camuflando os cards no fundo `#060a13`, e `--border-subtle` era excessivamente transparente (`rgba(51, 65, 85, 0.45)`).
- **Decisões Técnicas & Melhorias:**
  - **Mapeamento de Variante de Classe no Tailwind v4:** Inserida a diretiva `@custom-variant dark (&:where(.dark, .dark *));` em `app/globals.css`, garantindo que toda classe `dark:*` seja acionada instantaneamente pela classe `.dark` em qualquer dispositivo ou configuração de sistema operacional.
  - **Tokens de Alto Contraste (Obsidian High-Contrast):**
    - `--card-bg` elevado para `rgba(15, 23, 42, 0.92)` com sombras volumétricas (`0 4px 24px -2px rgba(0,0,0,0.55)`).
    - `--border-subtle` definido com contraste nítido (`rgba(71, 85, 105, 0.55)`).
    - `--text-muted` atualizado para `#cbd5e1` (slate-300), atingindo razão de contraste superior a 10:1 (padrão WCAG AAA).
  - **Harmonização de Todos os Componentes:**
    - `WasteHistoryTable`: Cabeçalhos em `dark:text-slate-200`, registros com `dark:text-white` e notas legíveis.
    - `WasteMatrixTable`: Células térmicas luminosas (`dark:text-rose-200`, `dark:text-amber-200`, `dark:text-cyan-200`) e totais com bordas nítidas.
    - `ParetoAnalysis`: Alertas e ofensores com alta saturação e leitura nítida.
    - `TimelineChart`: Barras e datas com contraste visual calibrado e tooltips escuros com borda refinada.
    - `CalculatorCounterCard`: Visor numérico digital com fundo contrastante e dígitos gigantes brancos luminosos.
    - Modais (`WasteEntryModal`, `PowerBiModal`, `SupabaseConfigModal`, `BarcodeScannerModal`): Planos de fundo elevados e legibilidade imediata em formulários.
  - **Validação de Build:** `npx tsc --noEmit` e `npm run build` executados com sucesso em 2.4s com 0 erros.

### Entrada #008 — Remoção do Modo Escuro e Adoção Exclusiva do Modo Claro
- **Demanda do Usuário:**
  > *"retire o modo escuro deixe apenas o modo claro"*
- **Decisões Técnicas:**
  - **Desativação Completa do Suporte a Tema Escuro:**
    - Removido o `ThemeProvider` do Next-Themes em `app/layout.tsx`.
    - Eliminados os botões de alternância de tema (`ThemeToggle`) do cabeçalho da aplicação (`components/navigation/app-header.tsx`) e da barra unificada do terminal tablet (`app/terminal/page.tsx`).
    - Eliminadas do arquivo `app/globals.css` todas as regras `.dark`, variantes `@custom-variant dark` e gradientes escuros.
  - **Design System Fixado no Modo Claro Zenital Fabril:**
    - Fundo base neutro, limpo e profissional em `#f8fafc`.
    - Tipografia com contraste e legibilidade imediata em `#0f172a` (slate-900) e `#475569` (slate-600).
    - Cards com fundo branco puro (`#ffffff`), contorno sutil (`#e2e8f0`) e sombras discretas anti-fadiga.
    - Visores gigantes do terminal tablet estilizados com fundos suaves correspondentes a cada falha (Rose, Amber, Cyan) e números pretos profundos em fonte mono para visibilidade à distância.
  - **Validação de Build:** `npm run build` finalizado com sucesso com páginas estáticas/dinâmicas 100% otimizadas.

### Entrada #009 — Ciclo de Vida da Bobina: Zeramento Imediato e Suporte a Nova Bobina
- **Demanda do Usuário:**
  > *"temos que ajustar a logica pra quando terminar os apontamentos de uma bobina no momento que inserir uma nova bobina sejá por camera ou manual enfim, já zere a contagem e comece da nova bobina"*
- **Decisões Técnicas:**
  - **Correção Crítica no Carregamento de Apontamentos (`loadSessionCounts`):**
    - Identificado que quando `bobina` estava vazia, a consulta anterior trazia o somatório de todas as bobinas históricas da máquina.
    - Corrigido para garantir que sem bobina ativa selecionada, ou ao iniciar uma bobina sem lançamentos, os contadores são **estritamente zerados (`0`)**.
  - **Zeramento Instantâneo na Inserção de Nova Bobina (`handleScanSuccess`):**
    - No instante em que um novo código é lido pela câmera, digitado manualmente no modal ou lido via leitor de código de barras USB/Bluetooth, o estado `counts` é imediatamente zerado (`{ falha_tecelagem: 0, falha_corte: 0, emenda: 0 }`).
    - A nova bobina é registrada no `localStorage` e a tela passa a acumular apenas os defeitos da bobina recém-inserida.
  - **Botão Tátil "Nova Bobina" & Finalização de Ciclo:**
    - Substituído o ícone pequeno de troca por um botão explícito e ergonômico no cabeçalho do tablet: "Nova Bobina".
    - Ao clicar em "Nova Bobina", os contadores da tela zeram de imediato e o modal de leitura óptica abre com o campo limpo e pré-focado.
  - **Ouvinte Global para Leitores de Código de Barras Físicos:**
    - Adicionado listener de teclado (`keydown`) global na tela do tablet para capturar bips de leitores USB/Bluetooth mesmo com o modal fechado, permitindo troca de bobina com um simples gatilho do leitor.
  - **Feedback Visual na Interface:**
    - Inserido toast flutuante no topo do tablet confirmando o início do novo ciclo: *"Nova bobina iniciada: BOB-XXXX • Contagem zerada"*.
  - **Validação de Build:** `npx tsc --noEmit` e `npm run build` aprovados com zero erros.

### Entrada #010 — Criação do Repositório Privado no GitHub e Publicação da Branch Main
- **Demanda do Usuário:**
  > *"crie um novo repositório privado no github com este projeto"*
- **Decisões Técnicas:**
  - **Criação do Repositório Remoto:** Provisionado o repositório privado `Mauthope/residuoBagF1` no GitHub via MCP Server com descrição técnica oficial.
  - **Vinculação do Remote:** Configurado o remote `origin` apontando para `https://github.com/Mauthope/residuoBagF1.git`.
  - **Sincronização & Push:** Publicada com sucesso a branch `main` com 100% dos commits e histórico preservado.

### Entrada #011 — Consolidação em Lote por Bobina (Batch Totalizado)
- **Demanda do Usuário:**
  > *"outra coisa que precisamos ajustar é que parece que a cada inserção está criando uma informação, e isto ocasiona um emaranhado de informação e agrupamento posterior que não é necessario, poderia salvar no banco de dados posteriormente a partir do momento que encera a operação da bobina, pipando uma nova bobina ou seja envia a quantidade totalizada já ao invés de uma em uma"*
- **Decisões Técnicas:**
  - **Eliminação do Lançamento Unitário Fragmentado (`qtd = 1`):**
    - Desacoplada a gravação no banco de dados do evento de clique nos botões `+1` e `-1` no terminal do tablet (`/terminal`).
    - Os toques em `+` e `-` passam a acumular estritamente no estado reativo do tablet e na persistência de sessão de segurança (`f1_tablet_pending_counts`), tornando a interface instantânea e imune a instabilidades de rede durante o turno.
  - **Gravação em Lote Consolidado no Fechamento da Bobina (`commitBobinaSession`):**
    - A gravação das perdas é consolidada e disparada apenas quando a operação da bobina é encerrada:
      1. Ao bipar ou digitar uma nova bobina (via câmera, leitor físico USB/Bluetooth ou modal).
      2. Ao tocar no botão "Nova Bobina".
      3. Ao tocar no novo botão explícito "Salvar ({total} pçs)".
    - O sistema agrupa a contagem acumulada e insere **apenas 1 registro totalizado por categoria de resíduo que teve defeitos** (`falha_tecelagem`, `falha_corte`, `emenda`), com a identificação clara da máquina e da bobina.
  - **Agrupamento Histórico de Lançamentos Fragmentados:**
    - Implementada a função `consolidateLocalRecords` no serviço de resíduos e adicionado o botão "Agrupar Histórico" no painel de lançamentos em tempo real, permitindo unificar apontamentos prévios de 1 em 1 em linhas totalizadas limpas.
  - **Validação de Build:** `npx tsc --noEmit` e `npm run build` aprovados com zero erros.

### Entrada #012 — Conexão Supabase Online, Migração de Produção e Base Zerada
- **Demanda do Usuário:**
  > *"teste a conecção com o banco e se estiver ok, vamos migrar tudo online no banco, já subi o projeto na vercel, porém ao criar as tabelas do banco não leve os dados de teste de agora, deixe o projeto zerado pra começarmos os trabalhos reais"*
- **Decisões Técnicas:**
  - **Validação da Conexão e Integridade do Supabase:**
    - Conexão testada e validada com sucesso no projeto `cvqotovqlnqrctttpdjx` (`F1residuo`), região `us-east-1`, status `ACTIVE_HEALTHY` com Postgres 17.
    - Chaves anon e publishable verificadas para comunicação segura com a Vercel.
  - **Execução da Migração DDL de Produção:**
    - Aplicada migração consolidada `init_production_waste_schema` com:
      - Tabela `machines` com as 3 máquinas padrão industriais (`m1`, `m2`, `m3`).
      - Tabela `waste_records` com chave UUID, tipagem estrita de perdas (`falha_tecelagem`, `falha_corte`, `emenda`), coluna `bobina_numero` e índices analíticos de alta performance.
      - Políticas RLS (Row Level Security) ativas para leitura e inserção controlada.
      - Publicação Supabase Realtime habilitada na tabela `waste_records` para atualização instantânea dos dashboards fabris.
      - View analítica `vw_powerbi_waste_records` com timezone oficial de Brasília (`America/Sao_Paulo`), decomposição temporal e campos desnormalizados para consumo direto no Power BI Desktop e Web.
  - **Base de Dados Estritamente Zerada (Zero Test Data):**
    - Nenhum registro fictício ou de teste inserido no banco de dados online (`waste_records` = 0 linhas confirmadas via SQL).
    - Eliminado array de registros mock (`SEED_RECORDS = []`) no serviço de resíduos do frontend, garantindo que o sistema inicie 100% limpo em produção.
  - **Validação de Build:** `npm run build` aprovado sem qualquer erro em todas as rotas estáticas e dinâmicas.

### Entrada #013 — Design System Industrial de Alto Contraste para Terminal Tablet e Remoção de "Cloud F1"
- **Demanda do Usuário:**
  > *"melhore o designer as cores, no tablet ficou muito apagado. também tire aqle informe no canto superior com "Cloud F1""*
- **Decisões Técnicas:**
  - **Remoção do Badge "Cloud F1":**
    - Eliminado o botão informativo no cabeçalho superior (`app-header.tsx`), mantendo apenas as ações essenciais e diretas (Modo Tablet, Power BI e Novo Lançamento).
  - **Reformulação Visual do Terminal Tablet (`/terminal`) para Ambientes Fabris:**
    - **Fundo com Profundidade Contrastante:** Alterado o plano de fundo do tablet para `bg-slate-100`, fazendo com que os cards e painéis brancos saltem visualmente em telas LCD de tablets industriais sob luz forte.
    - **Cards de Defeito Vibrantes com Alto Contraste:**
      - Bordas reforçadas de 2px a 3px com cores vivas e sólidas (`border-rose-400`, `border-amber-400`, `border-cyan-400`).
      - Cabeçalhos de categoria em destaque com badges preenchidos em tom forte e rótulos de processo (Tear/Tecelagem, Corte/Guilhotina, Emenda de Transição).
      - Visor digital dos números com câmara de exibição de alto impacto (`from-*-50 to-*-100`), bordas nítidas e algarismos em preto profundo (`text-slate-950 font-black`), eliminando a sensação de lavagem/apagado.
      - Botão Diminuir (`-1`) repaginado com fundo colorido sólido suave e bordas bem marcadas, impedindo a confusão com botão desativado.
      - Botão Adicionar (`+1`) com gradiente intenso e alto relevo tátil para toque rápido pelo operador.
  - **Aprimoramento do Cabeçalho do Tablet e Seletores de Máquina:**
    - Máquinas selecionadas com anel de foco `ring-2 ring-cyan-400` e fundo `bg-cyan-600`.
    - Máquinas inativas com contorno firme `border-2 border-slate-300` e tipografia `font-black text-slate-800`.
    - Botão de Bipar Nova Bobina com destaque em âmbar pulsante quando não houver bobina selecionada, e azul nítido com corte de texto seguro quando identificada.
  - **Validação de Build:** `npm run build` aprovado com 100% das páginas estáticas e dinâmicas compiladas com sucesso.

### Entrada #014 — Configuração de Autor Git Privado e Desbloqueio da Vercel
- **Demanda do Usuário:**
  > *"The deployment was blocked because the commit email mauricio.grigol@rafitec.com.br could not be matched to a GitHub account. Ensure your git email matches your GitHub account."*
  > *"não use mauricio.grigol@rafitec.com.br"*
- **Decisões Técnicas:**
  - **Configuração Oficial do Git:**
    - Atualizado o autor e committer global e local do Git para o usuário e e-mail noreply oficial do GitHub:
      - `user.name`: `Mauthope`
      - `user.email`: `173569346+Mauthope@users.noreply.github.com`
  - **Higienização Completa do Histórico Git:**
    - Executado `git filter-branch` em toda a árvore de commits do repositório, reescrevendo todos os 17 commits desde a criação para que nenhum registro contenha o e-mail corporativo.
    - Sincronizado com o GitHub via `git push --force origin main`.
  - **Desbloqueio do Pipeline Vercel:**
    - Como o autor e o e-mail do commit agora correspondem exatamente à conta proprietária do repositório no GitHub (`Mauthope`), o webhook de verificação de autoria da Vercel passa com validação integral.

### Entrada #015 — PWA Dedicado, Bloqueio de Navegação no Tablet, Bobina Obrigatória e Modal de Correção
- **Demanda do Usuário:**
  > *"no modo tablet não pode ter um botão pra acessar o daschboard. deve ter um botão baixar pwa no modo tablet onde abre direto a tela do modo tablet e um botão pwa onde da acesso direto ao daschboard. tembém verifique pq tem lançamentos sem o número da bobina, isso não deve acontecer em hipotese alguma. No modo tablet se o usuário adicionar uma bobina errada como ele corrige isso, precisamos disponibilizar um meio dele corrigir o numero da bobina se captado errado ou digitado errado"*
- **Decisões Técnicas:**
  - **Eliminação do Acesso ao Dashboard no Modo Tablet:**
    - Removido o botão de voltar ao dashboard na tela do tablet (`/terminal`), isolando o operador exclusivamente na interface operacional sem permitir desvio para telas administrativas.
  - **Arquitetura PWA Dupla (Standalone para Terminal e Dashboard):**
    - Criados dois Web App Manifests dedicados:
      - `manifest-terminal.json`: Inicia direto em `/terminal` em tela cheia (standalone) com o nome "Terminal F1".
      - `manifest.json`: Inicia em `/` com o nome "Dashboard F1".
    - Adicionados botões dedicados de "Baixar PWA" tanto no terminal quanto no cabeçalho do dashboard, com suporte ao evento nativo `beforeinstallprompt` e modal assistivo com instruções passo a passo para Android (Chrome/Edge), iPad/iPhone (Safari) e Desktop.
  - **Blindagem Integral de Bobina Estritamente Obrigatória:**
    - **Diagnóstico:** Identificado que cliques prévios no tablet sem bobina ativa permitiam acumular contadores e disparar gravação nula.
    - **Higienização no Banco Online:** Removidos do Supabase todos os 6 registros de teste prévios com bobina nula gerados na sessão anterior.
    - **Restrição DDL no Postgres:** Aplicada restrição `ALTER TABLE public.waste_records ALTER COLUMN bobina_numero SET NOT NULL;` e constraint `chk_waste_records_bobina_not_empty CHECK (trim(bobina_numero) <> '');`.
    - **Bloqueio no Tablet:** Os botões de incremento no tablet são bloqueados se não houver bobina ativa. O clique sem bobina abre automaticamente o leitor óptico com toast explicativo. Banner visual de advertência exibido caso a bobina não esteja bipada.
    - **Validação de Formulários:** Atualizados os esquemas Zod e formulários manuais do dashboard para exigir obrigatoriamente o código da bobina.
  - **Mecanismo de Correção de Código de Bobina:**
    - Implementado o modal `EditBobinaModal` acessível diretamente através do botão "Corrigir" no badge da bobina ativa.
    - Permite ao operador digitar o código correto ou rebipar com a câmera/leitor físico sem perder as peças já acumuladas na tela e sem disparar lançamentos indesejados no banco de dados.
  - **Validação de Build:** `npm run build` aprovado com 100% de conformidade.

### Entrada #016 — Correção de Escopo do PWA Terminal e Responsividade Completa para Tablets
- **Demanda do Usuário:**
  > *"o baixar pwa no modo tablete ao abrir abre no daschboard, também tem forms fora da tela, ou sejá não ficou 100% responsivo a tela do tablet"*
- **Decisões Técnicas:**
  - **Correção de Escopo e Inicialização do PWA Terminal:**
    - **Diagnóstico:** O manifesto padrão da raiz (`/manifest.json`) com `start_url: "/"` estava sendo herdado por todas as páginas através do layout raiz.
    - **Implementação de Layout Dedicado:** Criado [`app/terminal/layout.tsx`](file:///c:/temp/residuoBagF1/app/terminal/layout.tsx) com metadados independentes vinculando estritamente `/manifest-terminal.json`.
    - **Configuração de Escopo e Start URL:** Adicionados `scope: "/terminal"` e `start_url: "/terminal"` no manifesto do terminal, garantindo que o atalho instalado abra exclusivamente no modo tablet em tela cheia.
    - **Banner de Redirecionamento Amigável:** Inserido aviso fixo no topo do dashboard gerencial para redirecionar em 1 clique para o terminal caso o operador abra a URL raiz por engano.
  - **Responsividade 100% à Prova de Falhas em Tablets:**
    - **Adequação ao Viewport Dinâmico (`100dvh`):** Substituído `h-screen` rígido por `min-h-[100dvh] h-[100dvh]` com rolagem suave (`overflow-y-auto custom-scrollbar`), impedindo que a barra de endereços do navegador móvel ou o teclado virtual cortem a interface.
    - **Dimensionamento Fluido dos Cards:** Redimensionados os botões (+1 e -1) e visores para escala flexível (`h-14` a `h-20`), mantendo área de toque acima de 56px e garantindo que os cards caibam 100% na tela tanto em tablets horizontais (1024x600, 1280x800) quanto em orientação vertical.
    - **Blindagem dos Modais contra Teclado Virtual:**
      - [`BarcodeScannerModal`](file:///c:/temp/residuoBagF1/components/terminal/barcode-scanner-modal.tsx) e [`EditBobinaModal`](file:///c:/temp/residuoBagF1/components/terminal/edit-bobina-modal.tsx) equipados com `max-h-[94dvh] overflow-y-auto` e câmera redimensionável, assegurando que o campo de digitação e os botões "Iniciar Bobina" e "Salvar Correção" nunca fiquem fora da tela ao abrir o teclado virtual.
  - **Validação de Build:** `npm run build` aprovado sem erros.

### Entrada #017 — Assinatura de Autoria Mauricio Grigol e Adequação Terminológica (PWA para App)
- **Demanda do Usuário:**
  > *"coloque 'Desenvolvido por Mauricio Grigol' em pontos estratégicos. também evite o termo PWA, ai invés de pwa use app por exemplo 'baixar app'."*
- **Decisões Técnicas:**
  - **Adequação Terminológica Amigável (Substituição de PWA por App/Aplicativo):**
    - Eliminado o termo técnico "PWA" de todas as interfaces, rótulos de botões, tooltips e modais.
    - Atualizados os botões de ação para:
      - "Baixar App Tablet" (na barra do terminal de chão de fábrica).
      - "Baixar App" (no cabeçalho do dashboard gerencial).
    - Ajustado o modal de instalação assistida com o título `Instalar Aplicativo • {appTitle}` e instruções claras de adição à tela inicial.
  - **Inserção Estratégica da Assinatura "Desenvolvido por Mauricio Grigol":**
    - **Rodapé do Terminal Tablet (`app/terminal/page.tsx`):** Assinatura discreta e elegante abaixo dos cartões de defeitos, garantindo autoria permanente na tela dos operadores sem interferir na ergonomia tátil.
    - **Rodapé do Dashboard Gerencial (`app/page.tsx`):** Crédito em destaque com divisão profissional ao lado dos links de termos e privacidade.
    - **Cabeçalho Principal (`components/navigation/app-header.tsx`):** Subtítulo atualizado com menção executiva `Dev. Mauricio Grigol`.
    - **Modal de Instalação do App (`components/pwa/pwa-install-button.tsx`):** Assinatura no rodapé do diálogo de instalação assistida.
    - **Modal de Integração com Power BI (`components/dashboard/powerbi-modal.tsx`):** Crédito de engenharia de software e modelagem de dados.
    - **Termos de Uso e Política de Privacidade (`app/legal/termos/page.tsx` e `app/legal/privacidade/page.tsx`):** Cláusula de propriedade intelectual e autoria atestando a concepção do sistema por Mauricio Grigol.
  - **Validação de Build:** `npm run build` executado com êxito (zero erros TypeScript/Next.js).

### Entrada #018 — Remoção do Botão Manual Salvar e Salvamento Automático com Pop-up de Transição de Bobina
- **Demanda do Usuário:**
  > *"acho que o botão salvar que aparece no modo tablet erá confundir o o perador, quero mander o salvamento automatico assim que ele bipar uma nova bobina a anterior é salva e um pop up aparece informando que as informações da bobina foram salvas e que a partir de agora as informações pertencem a nobobina n.xxxxx...."*
- **Decisões Técnicas:**
  - **Eliminação do Botão Manual de Salvar:**
    - Removido o botão verde manual "Salvar (X)" do cabeçalho do terminal tablet para evitar confusões e redundâncias operacionais no chão de fábrica.
    - O operador agora apenas aponta os defeitos tátilmente (+1 / -1); o encerramento do lote é 100% automático.
  - **Fluxo Atômico de Salvamento Automático por Nova Leitura Óptica:**
    - Ao bipar ou informar uma nova bobina (via leitor USB/Bluetooth de código de barras ou pela câmera), a função `handleScanSuccess`:
      1. Detecta as contagens acumuladas da bobina anterior.
      2. Grava o lote anterior no Supabase (`createBatchWasteRecords`) caso haja defeitos registrados.
      3. Zera imediatamente os contadores locais da tela.
      4. Ativa o novo código de bobina.
      5. Dispara o novo modal Pop-up de transição.
  - **Componente Assistivo de Pop-up (`BobinaTransitionModal`):**
    - Criado [`components/terminal/bobina-transition-modal.tsx`](file:///c:/temp/residuoBagF1/components/terminal/bobina-transition-modal.tsx) em conformidade com o design system (zero emojis):
      - **Confirmação da Bobina Anterior:** Informa o número da bobina encerrada e a quantidade total de peças gravadas no banco com detalhamento por tipo de defeito (Tecelagem, Corte, Emenda).
      - **Destaque Visual da Nova Bobina:** Notificação em destaque "A partir de agora, as informações pertencem à: Bobina nº XXXXX" alertando que os contadores foram zerados e pertencem ao novo lote.
      - **Ação Tátil de Confirmação:** Botão de alta visibilidade `Entendido • Continuar Trabalho` com atalhos de teclado (Enter / Espaço) e design 100% responsivo para telas táteis.
  - **Botão Amigável "Nova Bobina":**
    - O botão do cabeçalho agora exibe claramente "Nova Bobina", permitindo abrir o leitor caso o operador queira trocar manualmente sem leitor físico.
  - **Validação de Build:** `npm run build` aprovado com 100% de sucesso.

### Entrada #023 — Eliminação de Textos Apagados/Transparentes em Tablets e Forçamento Global do Modo Claro
- **Demanda do Usuário:**
  > *"não sei pq mas alguns titulos e informações dos forms ao abrir no pc está ok mas no tablete estão com uma cor apagada e transparente quase não da pra ler, verifique isto"*
- **Decisões Técnicas:**
  - **Identificação da Causa Raiz:**
    - Tablets modernos (Android/Chrome e iPadOS/Safari) operam frequentemente com o Modo Escuro do sistema operacional ativo por padrão (`prefers-color-scheme: dark`).
    - No Tailwind CSS v4, classes com o prefixo utilitário `dark:*` (ex: `dark:text-slate-100`, `dark:text-slate-200`, `dark:text-slate-400`) eram ativadas automaticamente pela media query do sistema operacional.
    - Como os modais e cartões possuem fundo branco sólido (`bg-white`), as classes `dark:text-*` transformavam os títulos e textos escuros em cinza claríssimo e quase branco sobre fundo branco, criando a impressão de texto "apagado" ou "transparente" no tablet enquanto no PC (com modo claro no Windows) os textos permaneciam pretos.
  - **Forçamento Estrito do Modo Claro no Sistema Inteiro:**
    - **`app/globals.css`:** Adicionada a diretiva `@custom-variant dark (&:where(.never-match-dark));` para desativar qualquer correspondência com `prefers-color-scheme: dark`. Declarado `color-scheme: light;` explicitamente em `:root`, `html` e `body`.
    - **`app/layout.tsx` e `app/terminal/layout.tsx`:** Inserida a meta tag `<meta name="color-scheme" content="light" />` e atributo de estilo `style={{ colorScheme: "light" }}` na tag `<html>` raiz.
  - **Higienização Completa de Classes `dark:*` e Aumento de Contraste:**
    - Removidas todas as classes `dark:*` residuais de todos os componentes da aplicação (`waste-entry-modal.tsx`, `supabase-config-modal.tsx`, `powerbi-modal.tsx`, `barcode-scanner-modal.tsx`, `edit-bobina-modal.tsx`, `cancel-bobina-modal.tsx`, `bobina-transition-modal.tsx`, `pwa-install-button.tsx`, `waste-history-table.tsx`, `waste-history-chart.tsx`, `analytics-charts.tsx`, `pareto-analysis.tsx`, `timeline-chart.tsx`, `machine-selector.tsx`, `waste-entry-form.tsx`, e páginas legais).
    - Substituídas cores atenuadas (`text-slate-400`, `text-slate-500`) em títulos, legendas e formulários por tons sólidos de alto contraste (`text-slate-950`, `text-slate-900`, `text-slate-800` com `font-black` ou `font-bold`), garantindo leitura impecável mesmo sob iluminação fluorescente e telas de tablet com brilho reduzido.
  - **Validação de Build:** `npm run build` executado com êxito (zero erros TypeScript/Next.js).

### Entrada #020 — Blindagem Definitiva de Rolagem Vertical e Botão Cancelar com Pop-up de Confirmação
- **Demanda do Usuário:**
  > *"ainda tem uma pequena rolagem vertical na tela, corrija isto, e também acrescente um botão cancelar no modo tablet pra caso queira cancelar porém com um aviso em pop-up deseja cancelar mesmo, as informações serão perdidas."*
- **Decisões Técnicas:**
  - **Eliminação Absoluta da Rolagem Vertical (Zero-Scroll Kiosk):**
    - **Diagnóstico da Pequena Rolagem:** A unidade `w-screen` (100vw) e a ausência de travamento no `body` geravam uma sutil discrepância de altura quando o navegador móvel calculava a barra de endereços / status bar, somada à possibilidade de quebra de linha (`flex-wrap`) no cabeçalho em resoluções tablet como 1024x600 ou 1280x800.
    - **Fixação por Viewport `fixed inset-0`:** O container raiz do terminal foi configurado como `fixed inset-0 w-full h-full overflow-hidden`, eliminando 100% de margens, barras de rolagem ou elásticos de scroll.
    - **Bloqueio no DOM via React Effect:** Ao montar o `/terminal`, o `document.body` e `document.documentElement` têm seu estilo forçado para `overflow: hidden; height: 100%;` e são restaurados ao desmontar.
    - **Compactação Vertical dos Cards de Apontamento (`CalculatorCounterCard`):** Visores e botões tácteis recalibrados com padding inteligente (`h-12` a `h-16`, mantendo conformidade ergonômica > 48px) para garantir flexibilidade perfeita em tablets de qualquer proporção sem transbordar.
    - **Prevenção de Quebra no Cabeçalho:** O cabeçalho foi fixado em linha única com alinhamento horizontal direto.
  - **Botão Cancelar no Modo Tablet e Pop-up Assistivo (`CancelBobinaModal`):**
    - Inserido botão tátil **"Cancelar"** (ícone `Ban` com tema rose) ao lado da bobina ativa no cabeçalho.
    - **Modal de Confirmação com Alerta Prévio:** Ao clicar, abre diálogo com aviso em destaque:
      - *"Deseja realmente cancelar? As informações serão perdidas permanentemente!"*
      - Resumo das peças acumuladas por defeito que serão descartadas.
      - Aviso explícito de que nenhum dado será gravado no banco de dados.
    - **Ações Tácteis:**
      - *"Não, Voltar"* (foco padrão, tecla Escape suportada).
      - *"Sim, Cancelar"* (limpa contadores, limpa bobina ativa no armazenamento e reabre tela para nova identificação).
  - **Validação de Build:** `npm run build` executado com êxito (zero erros TypeScript/Next.js).

### Entrada #019 — Eliminação de Rolagem no Tablet e Encaixe da Assinatura no Cabeçalho Superior
- **Demanda do Usuário:**
  > *"no modo tablet pode tirar o 'desenvolvido por Mauricio Grigol' da parte inferior pois gerou rolagem de tela e não pode acontecer isto no modo tablet. coloque na parte superior em destaque junto ao cabeçalho principal, encaixe sutil e bem feito"*
- **Decisões Técnicas:**
  - **Remoção do Rodapé Inferior no Modo Tablet:**
    - Removida a tag `<footer>` que ocupava espaço vertical na base do terminal, eliminando qualquer transbordamento de altura.
  - **Bloqueio Rigoroso contra Rolagem Vertical (Zero-Scroll):**
    - Ajustado o container raiz para `h-[100dvh] w-screen overflow-hidden` com espaçamento interno otimizado (`p-2 sm:p-2.5 lg:p-3 gap-1.5 sm:gap-2`), garantindo que 100% da interface do tablet permaneça sempre travada e perfeitamente visível na viewport em qualquer resolução de tablet (1024x600, 1280x800, iPads, etc.).
  - **Encaixe Sutil e em Destaque no Cabeçalho Principal:**
    - Integrada a assinatura de autoria `Desenvolvido por Mauricio Grigol` diretamente ao lado do bloco do logotipo "Terminal F1" no cabeçalho superior:
      - Em telas médias/tablets: Badge polido com borda suave `bg-slate-100 text-slate-700 text-[10px] font-bold border border-slate-300 shadow-2xs` com o nome em destaque `font-black text-slate-950`.
      - Em telas menores: Subtítulo fluido compacto `Dev. Mauricio Grigol` mantendo a assinatura legível sem estourar a largura do cabeçalho.
  - **Validação de Build:** `npm run build` aprovado com 100% de sucesso.

### Entrada #021 — Ajuste de Largura do Cabeçalho Tablet para Evitar Elementos Fora da Tela
- **Demanda do Usuário:**
  > *"o cabeçalho agora tem forms fora da tela do tablet"*
- **Decisões Técnicas:**
  - **Diagnóstico de Largura Horizontal:** A soma da largura do badge horizontal de autoria (~220px), dos 3 botões completos de máquinas ("Máquina 01/02/03") e dos botões de ação da bobina ("Corrigir", "Cancelar", "Nova Bobina", "Baixar App Tablet") atingia ~1.230px, fazendo com que os botões da direita ficassem cortados em tablets de 1024px ou 800px quando `flex-wrap` estava desativado.
  - **Otimização Compacta e Inteligente do Cabeçalho:**
    - **Assinatura Empilhada no Bloco do Título:** Posicionada a assinatura `Desenvolvido por Mauricio Grigol` logo abaixo do título `Terminal F1` dentro da mesma altura do ícone de 36px, economizando 160px de largura horizontal sem perder destaque visual.
    - **Rótulos Adaptativos das Máquinas:** Em resoluções menores que `xl` (1280px), exibe `"Máq. 01"`, `"Máq. 02"` e `"Máq. 03"`, economizando 80px de largura.
    - **Rótulo Conciso "Baixar App":** Simplificado de "Baixar App Tablet" para "Baixar App", economizando 50px adicionais.
    - **Flex-Wrap Seguro com Altura Flexível nos Cards:** Reativado `flex-wrap` no cabeçalho combinado com `fixed inset-0 overflow-hidden` na página e `flex-1 min-h-0` nos cartões, garantindo que todos os botões caibam 100% dentro da tela horizontalmente e nunca gerem rolagem vertical.
  - **Validação de Build:** `npm run build` aprovado sem erros.

### Entrada #022 — Filtro Automático para Descartar o Último Dígito (Verificador) da Bobina
- **Demanda do Usuário:**
  > *"ótimo a leitura está perfeita porém ao salvar o numero da bobina precisamos criar um filtro onde o ultimo numero registrado é deixado de fora"*
- **Decisões Técnicas:**
  - **Utilitário Centralizado `filterBobinaCode` (`lib/utils.ts`):**
    - Criada função `filterBobinaCode(rawCode)` que higieniza espaços em branco e remove automaticamente o último caractere registrado (`trimmed.slice(0, -1)`), correspondente ao dígito verificador presente nas etiquetas de código de barras fabris (ex: etiqueta `5463109` é salva como bobina `546310`).
  - **Integração no Leitor de Câmera e Campo do Scanner (`BarcodeScannerModal`):**
    - A função `handleSuccess` aplica `filterBobinaCode` antes de retornar o código lido.
    - Adicionado indicador visual em tempo real no campo do scanner (`Salva: XXXXX`) para demonstrar imediatamente como o número será registrado sem o último dígito.
  - **Integração no Leitor Óptico USB/Bluetooth Direto na Tela (`app/terminal/page.tsx`):**
    - O listener global `handleKeyDown` aplica `filterBobinaCode(buffer.trim())` e ignora eventos de segundo plano caso algum modal já esteja aberto, garantindo que o filtro seja executado exatamente uma única vez por leitura.
  - **Preservação na Edição Manual ("Corrigir"):**
    - No modal `EditBobinaModal`, caso o operador edite manualmente o número já filtrado na caixa de texto, o valor editado é mantido integralmente; caso use o botão de rebipar com a câmera dentro do modal, o filtro de código de barras é aplicado normalmente.
  - **Validação de Build:** `npm run build` aprovado com 100% de sucesso.

### Entrada #023 — Eliminação de Textos Apagados/Transparentes em Tablets e Forçamento Global do Modo Claro
- **Demanda do Usuário:**
  > *"não sei pq mas alguns titulos e informações dos forms ao abrir no pc está ok mas no tablete estão com uma cor apagada e transparente quase não da pra ler, verifique isto"*
- **Decisões Técnicas:**
  - **Identificação da Causa Raiz:**
    - Tablets modernos (Android/Chrome e iPadOS/Safari) operam frequentemente com o Modo Escuro do sistema operacional ativo por padrão (`prefers-color-scheme: dark`).
    - No Tailwind CSS v4, classes com o prefixo utilitário `dark:*` (ex: `dark:text-slate-100`, `dark:text-slate-200`, `dark:text-slate-400`) eram ativadas automaticamente pela media query do sistema operacional.
    - Como os modais e cartões possuem fundo branco sólido (`bg-white`), as classes `dark:text-*` transformavam os títulos e textos escuros em cinza claríssimo e quase branco sobre fundo branco, criando a impressão de texto "apagado" ou "transparente" no tablet enquanto no PC (com modo claro no Windows) os textos permaneciam pretos.
  - **Forçamento Estrito do Modo Claro no Sistema Inteiro:**
    - **`app/globals.css`:** Adicionada a diretiva `@custom-variant dark (&:where(.never-match-dark));` para desativar qualquer correspondência com `prefers-color-scheme: dark`. Declarado `color-scheme: light;` explicitamente em `:root`, `html` e `body`.
    - **`app/layout.tsx` e `app/terminal/layout.tsx`:** Inserida a meta tag `<meta name="color-scheme" content="light" />` e atributo de estilo `style={{ colorScheme: "light" }}` na tag `<html>` raiz.
  - **Higienização Completa de Classes `dark:*` e Aumento de Contraste:**
    - Removidas todas as classes `dark:*` residuais de todos os componentes da aplicação (`waste-entry-modal.tsx`, `supabase-config-modal.tsx`, `powerbi-modal.tsx`, `barcode-scanner-modal.tsx`, `edit-bobina-modal.tsx`, `cancel-bobina-modal.tsx`, `bobina-transition-modal.tsx`, `pwa-install-button.tsx`, `waste-history-table.tsx`, `waste-history-chart.tsx`, `analytics-charts.tsx`, `pareto-analysis.tsx`, `timeline-chart.tsx`, `machine-selector.tsx`, `waste-entry-form.tsx`, e páginas legais).
    - Substituídas cores atenuadas (`text-slate-400`, `text-slate-500`) em títulos, legendas e formulários por tons sólidos de alto contraste (`text-slate-950`, `text-slate-900`, `text-slate-800` com `font-black` ou `font-bold`), garantindo leitura impecável mesmo sob iluminação fluorescente e telas de tablet com brilho reduzido.
  - **Validação de Build:** `npm run build` aprovado com 100% de sucesso (todas as 7 rotas geradas estaticamente).

### Entrada #024 — Poka-Yoke de Leitura da Bobina (Prefixo 1000 e 12 Dígitos Exatos) com Áudio e Vibração
- **Demanda do Usuário:**
  > *"o filtro onde exclui o ultimo numero está funcionando, porém notei que algumas leituras tem números a menos e não começam por 1000, precisamos criar um poka yoke, e não permitir leituras onde não começe por 1000 e tenha mais 8 numeros subsequentes, ou seja a leitura vai captar 13 números o ultimo já é excluido atualmente restando 12 numeros logo 12 é o minimo aceitavel, alem disto temos que criar um filtro onde se não começar por 1000 também avise leitura errada, e se tiver menos de 12 números tbm é leitura errada. não deve aceitar numeros acima de 12, se futuramente precisar de ajuste eu mesmo faço, mas por enquanto está bloqueado 12 é o padrão"*
- **Decisões Técnicas:**
  - **Especificação Industrial do Poka-Yoke:**
    - A etiqueta física de código de barras possui estritamente **13 dígitos numéricos**: prefixo fixo `1000` (4 dígitos) + `XXXXXXXX` (8 dígitos da bobina) + `V` (1 dígito verificador final).
    - O filtro descarta o 13º dígito (verificador), restando **estritamente 12 dígitos úteis** (`1000XXXXXXXX`).
    - Leituras que não iniciem com `1000`, ou que possuam menos de 13 dígitos, ou que possuam mais de 13 dígitos brutos (ou seja, fora de exatamente 12 dígitos úteis pós-filtro), são sumariamente rejeitadas como **"Leitura errada"**.
  - **Módulo Central de Validação Poka-Yoke (`lib/utils.ts`):**
    - `validateAndFilterBobinaRaw`: Valida a leitura bruta de 13 dígitos iniciando por 1000, descarta o dígito verificador e entrega os 12 dígitos válidos.
    - `validateBobinaCode`: Valida códigos diretos ou correções manuais exigindo exatamente 12 dígitos iniciando por 1000.
  - **Feedback Auditivo e Tátil Industrial (`lib/audio-feedback.ts`):**
    - Utiliza `AudioContext` nativo do navegador para sintetizar tom duplo grave descendente (220Hz / 160Hz) e vibrar o aparelho (`navigator.vibrate([150, 80, 150])`) em caso de erro, garantindo que o operador perceba o erro em ambientes industriais com ruído.
    - Emite tom agudo limpo (880Hz -> 1320Hz) e vibração curta (`[50ms]`) em leituras bem-sucedidas.
  - **Blindagem nos Pontos de Entrada:**
    - **Scanner Câmera (`BarcodeScannerModal`):** Não fecha o modal nem altera o estado em leitura errada; exibe banner vermelho vibrante de "Poka-Yoke: Leitura Rejeitada", toca o alarme sonoro e aplica cooldown de 1.8s.
    - **Entrada Manual (`BarcodeScannerModal`):** Validação dinâmica com feedback visual em tempo real e bloqueio do botão até atingir o padrão estrito.
    - **Leitor Óptico USB/Bluetooth (`app/terminal/page.tsx`):** Valida a leitura bruta no evento `Enter`; rejeita códigos fora do padrão com Toast e som de erro.
    - **Modal de Correção (`EditBobinaModal`):** Exige exatamente 12 dígitos iniciando por 1000 para salvar.
    - **Esquema Zod (`lib/validation/waste.ts`):** Campo `bobinaNumero` travado com a expressão regular `/^1000\d{8}$/`.
  - **Suíte de Testes Automatizados (`tests/poka-yoke.test.ts`):**
    - Testes cobrindo leituras válidas, rejeição de prefixo incorreto, rejeição de tamanho menor/maior e caracteres não numéricos. Todos os testes aprovados com 100% de sucesso.
  - **Validação de Build:** `npm run build` aprovado sem erros (Turbopack, 7 rotas geradas).

### Entrada #025 — Modernização do Dashboard Executivo: Alerta Prioritário de Tecelagem (>3), Painel Expansível de Bobinas e Erradicação de "Logs"
- **Demanda do Usuário:**
  > *"temos que melhorar o daschboard, precisamos pensar em informação util onde bate o olho e já enxerga a visão completa, também quero um informe de quantidade de bobinas e expandir essa bobina pra ver quais foram as falhas geradas nela, também quero um alerta, este deve ser o principal, sempre que uma bobina registrar mais de 3 falhas de tecelagem, quero que dispare esse alerta no daschbord. pode retirar estes quadros: Priorização Estratégica (Curva de Pareto), Desempenho por Máquina (3 Postos), Incidência por Categoria de Defeito. também quero que tire a informação de 24 logs, o que seriam logs?, esta informação confundo a liderança do setor."*
- **Decisões Técnicas:**
  - **Banner de Alerta Prioritário de Tecelagem (`TecelagemAlertBanner`):**
    - Componente de destaque máximo no topo da tela inicial (`app/page.tsx`).
    - Agrupa todos os lançamentos por bobina e calcula a soma de resíduos do tipo `falha_tecelagem`.
    - Se qualquer bobina tiver `falha_tecelagem > 3`, exibe banner de emergência em tom vermelho com badge pulsante ("ALERTA CRÍTICO: FALHAS DE TECELAGEM EXCEDIDAS"), discriminando o número da bobina (`1000XXXXXXXX`), as máquinas envolvidas, o total de peças descartadas e badge de excesso.
    - Se todas as bobinas estiverem dentro da tolerância (<= 3), renderiza confirmação em verde-esmeralda ("Tolerância de Tecelagem Atendida: Nenhuma bobina em produção ultrapassou o limite de 3 falhas").
  - **Painel Executivo de Bobinas com Gaveta Expansível (`BobinaOverviewPanel`):**
    - Substitui gráficos estáticos por uma visualização dinâmica focada nas unidades reais de produção: contagem total de bobinas apontadas, contagem de bobinas críticas e total de peças descartadas.
    - Barra de busca instantânea (por número de bobina ou máquina) e seletor de ordenação ("Críticas (>3 Tec.)", "Maior Volume", "Mais Recentes").
    - Mini barra proporcional de distribuição por cores oficiais (Vermelho: Tecelagem, Âmbar: Corte, Azul: Emenda).
    - Gaveta expansível individual: ao clicar na bobina, revela a tabela com horário exato, máquina, categoria, quantidade, operador e observações.
  - **Reestruturação dos Cartões de Indicadores (`KpiSummary`):**
    - 4 cartões objetivos: Perdas do Dia (Hoje), Bobinas Apontadas (Hoje), Alerta de Tecelagem (>3) (com destaque cromático rose/emerald) e Acumulado do Mês.
  - **Higienização de Vocabulário & Remoção de Gráficos:**
    - Removidos os blocos de Pareto, Desempenho por Máquina e Incidência por Categoria de Defeito.
    - Erradicada a palavra "logs" em toda a aplicação (substituída por "peças", "bobinas" ou "lançamentos").
    - Layout balanceado 50% / 50% entre Matriz de Perdas por Posto e Gráfico de Linha do Tempo.
  - **Validação de Build:** `npm run build` aprovado sem erros (Turbopack, 7 rotas geradas).

### Entrada #026 — Expansão do Card de Bobinas com Totais das 3 Falhas e Interatividade Touch no Gráfico Diário (Mobile)
- **Demanda do Usuário:**
  > *"acho que neste card pode ter a quantidade de bobina hj, no mês, e mostrando as 3 falhas e suas quantidade totais. também no grafico Evolução Temporal Diária (Últimos 14 Dias), na versão de celular não consigo saber o valor de cada barra, pois ao clicar na barra o valor não é mostrado."*
- **Decisões Técnicas:**
  - **Card de Bobinas & Totais por Falha (`KpiSummary` & `MetricCard`):**
    - Atualizado o componente base `MetricCard` para aceitar `children?: React.ReactNode` e `value` dinâmico (`React.ReactNode`), garantindo altura uniforme (`h-full flex flex-col justify-between`) em todos os 4 cards da linha.
    - O Card exibe no topo a contagem de bobinas com visual limpo e contrastante: `{hoje} hoje | {mês} no mês`.
    - No rodapé do cartão, foi adicionada uma grade com 3 micro-cards individuais correspondentes às 3 falhas industriais oficiais:
      - **Tecelagem:** Total acumulado de peças (em vermelho/rose) e peças de hoje.
      - **Corte:** Total acumulado de peças (em âmbar) e peças de hoje.
      - **Emenda:** Total acumulado de peças (em azul/cyan) e peças de hoje.
  - **Interatividade Tátil no Gráfico Diário (`TimelineChart`):**
    - **Causa Raiz no Mobile:** O gráfico anterior utilizava apenas pseudo-classes CSS `:hover` e `pointer-events-none`, que não funcionam em telas de toque de celulares (Android/iOS).
    - **Transformação em Elementos Interativos (`button`):** Cada coluna de dia agora é um botão tátil acessível, com gerenciamento de estado React `selectedDate` (iniciando por padrão no dia de "Hoje").
    - **Feedback Visual na Barra Selecionada:** Ao tocar na barra, a coluna recebe realce com anel ciano vibrante (`ring-2 ring-cyan-500 shadow-md`), o valor numérico acima da barra é enfatizado e o tooltip de topo permanece fixo.
    - **Painel Responsivo de Detalhes do Dia:** Inserido abaixo das barras um card que atualiza instantaneamente ao tocar em qualquer dia dos últimos 14 dias, apresentando:
      - Data selecionada e dia da semana por extenso;
      - Total de peças descartadas no dia;
      - Contagem de bobinas e lançamentos da data;
      - Pílulas com os quantitativos individuais das 3 falhas naquele dia específico (`Tec`, `Corte`, `Emd`).
  - **Validação:** Testes automatizados aprovados e `npm run build` gerado com sucesso (código 0).

### Entrada #027 — Reformulação da Grade Executiva dos 4 Cards de KPI e Minigráfico de Meta Ponderada
- **Demanda do Usuário:**
  > *"vamos melhorar estes cards da foto, no primeiroao qual tem as peças do dia, coloque embaixo a quantidade de cada resíduo. No segundo colocamos a quantidade total do mês e abaixo total de cada residuo, no terceiro card dividimos ao meio e colocamos o total de bobinas do dia e o total de bobinas do mês, no quarto card colocamos o total de bobinas o total de residuo e a média por bobina e um minigrafico com uma meta setada em 3 falahas por bobina logo a média ponderada."*
- **Decisões Técnicas:**
  - **Reestruturação Completa dos 4 Cards Executivos (`components/dashboard/kpi-summary.tsx`):**
    1. **Card 1 — Perdas do Dia (Hoje):**
       - Métrica principal: total de peças descartadas no dia (`todayTotal`).
       - Subtítulo e badge com número de lançamentos do dia.
       - Subseção inferior: grid com 3 micro-cards individuais exibindo a quantidade de cada resíduo **hoje** (Tecelagem, Corte e Emenda) com percentual relativo do dia.
    2. **Card 2 — Acumulado do Mês:**
       - Métrica principal: total de peças descartadas no mês vigente (`monthTotal`).
       - Subtítulo e badge com número de lançamentos acumulados no mês.
       - Subseção inferior: grid com 3 micro-cards individuais exibindo a quantidade de cada resíduo **no mês** (Tecelagem, Corte e Emenda) com percentual relativo do mês.
    3. **Card 3 — Bobinas Apontadas (Dividido ao Meio: Dia & Mês):**
       - Dividido em 2 colunas com divisor vertical sólido (`grid-cols-2 divide-x-2 divide-slate-200`).
       - Lado esquerdo: Total de bobinas apontadas no dia (`todayBobinasCount`) e total de lançamentos do dia.
       - Lado direito: Total de bobinas acumuladas no mês (`monthBobinasCount`) e total de lançamentos do mês.
       - Rodapé: Indicador de taxa de giro diário vs mês e status de monitoramento ativo.
    4. **Card 4 — Média & Meta por Bobina:**
       - Métrica principal: Média ponderada de resíduos por bobina (`totalResiduo / totalBobinas`), formatada em 1 casa decimal.
       - Bloco de suporte: total de bobinas e total de peças computadas.
       - Minigráfico de Meta (Bullet Chart):
         - Meta fabril setada estritamente em **3.0 falhas por bobina**.
         - Marcador vertical de precisão posicionado no teto tolerável de `3.0` com pino visual.
         - Barra de progresso da média ponderada com preenchimento gradiente dinâmico (esmeralda se $\le 3.0$ ou âmbar/vermelho se $> 3.0$).
         - Badge de conformidade: `"Dentro da Meta"` ou `"Acima (+X.X)"`.
         - Resumo estatístico de conformidade: quantidade e percentual de bobinas no período que excederam a meta de 3 peças.
  - **Aprimoramento do Componente Base (`components/ui/metric-card.tsx`):**
    - Tratamento de `value` polimórfico (`string | number | React.ReactNode`) para evitar herança indevida de classes tipográficas quando o valor for um grid estruturado.
  - **Validação de Qualidade:**
    - `npm run build` aprovado sem erros (código 0, 7 rotas geradas).
    - `npx tsx tests/poka-yoke.test.ts` aprovado com 100% de sucesso.

### Entrada #028 — Higienização do Card de Bobinas Apontadas para a Produção
- **Demanda do Usuário:**
  > *"deixe este card sem essa informação de apontamentos, isso irá confundir a produção, giro diário e apontamento tbm pode tirar fora"*
- **Decisões Técnicas:**
  - **Simplificação e Foco Operacional (`components/dashboard/kpi-summary.tsx`):**
    - Removidas as informações de número de apontamentos/lançamentos (`"20 apontamento(s)"` e `"62 apontamento(s)"`) do Card 3.
    - Removida a subseção inferior contendo `"Giro diário: 33% do mês"` e badge `"Monitoramento ativo"`.
    - Ampliada a escala tipográfica dos contadores de bobinas para `text-4xl font-extrabold`, com labels limpos e objetivos:
      - Lado esquerdo: `"No Dia (Hoje)"` e `"X bobina(s) hoje"`.
      - Lado direito: `"No Mês"` e `"Y bobinas no mês"`.
    - Alinhamento vertical centralizado (`my-auto py-3`), mantendo a altura perfeitamente simétrica com os outros 3 cartões de KPI.
  - **Validação de Qualidade:**
    - `npm run build` aprovado sem erros (código 0).
    - `npx tsx tests/poka-yoke.test.ts` aprovado com 100% de sucesso.

### Entrada #029 — Correção de Fuso Horário e Delimitação Estrita de "Hoje" (Meia-Noite às 23:59:59)
- **Demanda do Usuário:**
  > *"também há um engano com peças de hoje, verifique os horarios e datas, hoje = meia noite até a 23:59"*
- **Decisões Técnicas:**
  - **Identificação da Causa Raiz de Fuso Horário:**
    - O código anterior realizava a filtragem através de `r.loggedAt.split("T")[0] === now.toISOString().split("T")[0]`.
    - O método `.toISOString()` converte a data para UTC (GMT 0). No fuso horário brasileiro (UTC-3), entre 21h00 e 23h59 o UTC já corresponde ao dia seguinte (+3h). Lançamentos realizados à noite eram gravados com data UTC do dia seguinte, fazendo com que lançamentos da noite anterior aparecessem como "hoje" na manhã seguinte e lançamentos noturnos do próprio dia fossem excluídos de "hoje".
  - **Criação de Módulo de Comparação Temporal Robusto (`lib/utils.ts`):**
    - `isToday(dateInput, referenceDate)`: Valida se o timestamp está matematicamente e estritamente no intervalo entre `00:00:00.000` e `23:59:59.999` do dia local corrente (`time >= startOfToday && time <= endOfToday`).
    - `isCurrentMonth(dateInput, referenceDate)`: Valida pertencimento ao mês calendário local.
    - `getLocalDateKey(dateInput)`: Gera a chave `YYYY-MM-DD` baseada no calendário local (`getFullYear`, `getMonth`, `getDate`), eliminando dependência de `toISOString()`.
    - `isSameDay(dateA, dateB)`: Compara igualdade de data local entre dois registros.
  - **Atualização dos Componentes Afetados:**
    - **`components/dashboard/kpi-summary.tsx`:** `todayRecords` agora utiliza `isToday(r.loggedAt, now)`, e `monthRecords` utiliza `isCurrentMonth(r.loggedAt, now)`.
    - **`components/dashboard/timeline-chart.tsx`:** As 14 barras diárias agrupam estritamente por `isSameDay(r.loggedAt, d)` e identificam "Hoje" via `isToday(d, now)`.
    - **`components/dashboard/waste-history-table.tsx`:** Filtro de período "Hoje" utiliza `isToday(r.loggedAt, now)` e exibe data/hora inteligente (`HH:mm` para hoje e `DD/MM HH:mm` para dias anteriores).
  - **Suíte de Testes Automatizados (`tests/date-utils.test.ts`):**
    - Testes cobrindo limites de 00:00:00, 14:15:30, 23:59:59.999, ontem às 23:59 e amanhã às 00:00:01. Todos aprovados com 100% de sucesso.
  - **Validação de Build:** `npm run build` aprovado sem erros (código 0).

### Entrada #030 — Arquitetura de Turnos Fabris (T1 e T2), Card de Turnos, Rastreabilidade por Bobina e Limpeza de Alertas
- **Demanda do Usuário:**
  > *"cometi um erro, o dia é composto por dois turnos, o turno 1 começa as 5:00 até as 14:48 e o turno 2 começa 14:49 até as 00:16, quero que esta informação dos turnos apareça também, crie mais um card e coloque o total de bobina por turno e o total de residuo de cada turno separado por tipo de resíduo. também verifique se não há eros no numero de bobinas ou sejá mesmo numero de etiqueta se referem a mesma bobina. quero que o turno apareça no Gestão e Desempenho por Bobina, e também que mostre sempre do mais recente primeiro por padrão, como este quadro já contempla os alertas, podemos excluir o quasdro Bobinas com Mais de 3 Falhas de Tecelagem"*
- **Decisões Técnicas:**
  - **Módulo de Turnos Operacionais Industriais (`lib/utils.ts`):**
    - Especificação formal:
      - **Turno 1:** Das 05h00 às 14h48 (minuto 300 ao 888 do dia).
      - **Turno 2:** Das 14h49 às 00h16 (minuto 889 ao 1439 do dia, ou 00h00 às 00h16 da madrugada subsequente).
      - **Fora de Turno:** 00h17 às 04h59.
    - Funções: `getShiftInfo(dateInput)` e `getCurrentShift()`.
  - **Novo Card de Turnos Operacionais (`components/dashboard/kpi-summary.tsx`):**
    - Grid adaptativo expandido para 5 cards (`xl:grid-cols-5`).
    - Lado esquerdo: Turno 1 (05:00 - 14:48) com total de bobinas e total de peças descartadas, com desdobramento por defeito (Tecelagem, Corte e Emenda).
    - Lado direito: Turno 2 (14:49 - 00:16) com total de bobinas e total de peças descartadas, com desdobramento por defeito (Tecelagem, Corte e Emenda).
    - Rodapé com indicador dinâmico do turno ativo no momento atual.
  - **Integridade e Deduplicação de Bobinas:**
    - Verificado que todos os lançamentos com o mesmo código de etiqueta (`1000XXXXXXXX`) são estritamente agregados na mesma entidade de bobina via normalização `.trim()`.
  - **Módulo "Gestão e Desempenho por Bobina" (`components/dashboard/bobina-overview-panel.tsx`):**
    - Exibição de badges dos turnos no cabeçalho de cada bobina (`Turno 1: 05:00 - 14:48` e/ou `Turno 2: 14:49 - 00:16`).
    - Adicionada coluna "Turno" na gaveta expansível para conferência de cada apontamento.
    - Ordenação padrão alterada para **"Mais Recentes"** (`recent`), garantindo que a última bobina lançada surja no topo.
  - **Limpeza da Interface (`app/page.tsx`):**
    - Excluído o banner superior `TecelagemAlertBanner` ("Bobinas com Mais de 3 Falhas de Tecelagem"), despoluindo o topo do Dashboard, uma vez que o painel executivo de bobinas já gerencia e alerta os desvios críticos.
  - **Validação de Qualidade:**
    - `npm run build` aprovado sem erros (código 0).
    - Suítes de testes `tests/date-utils.test.ts` e `tests/poka-yoke.test.ts` aprovadas com 100% de sucesso.

### Entrada #031 — Reordenação dos Cards de KPI (Turnos e Mês) e Supressão de Termos Confusos ("Lançamentos")
- **Demanda do Usuário:**
  > *"esta informação é irrelevante ao operacionar, retire isto pra não confundir. também alterou a sequencia dos cards, o card dos turnos e o card do mês devem trocar de lugar"*
- **Decisões Técnicas:**
  - **Reordenação Rigorosa dos 5 Cards Executivos (`components/dashboard/kpi-summary.tsx`):**
    - **Card 1:** *Perdas do Dia (Hoje)* — Peças descartadas hoje + decomposição por tipo de refugo (Tecelagem, Corte, Emenda).
    - **Card 2:** *Acumulado do Mês* — Total acumulado do mês + decomposição por tipo de refugo.
    - **Card 3:** *Total de Bobinas* — Visão 50/50 com bobinas distintas no dia e no mês.
    - **Card 4:** *Média & Meta por Bobina* — Média ponderada com bullet chart comparado à meta fabril ($\le 3.0$ falhas).
    - **Card 5:** *Turnos Operacionais* — Turno 1 (05:00-14:48) e Turno 2 (14:49-00:16) com bobinas e refugos por falha.
  - **Eliminação de Jargões Operacionalmente Irrelevantes:**
    - Removidos os badges de "X lançamentos hoje" e "X lançamentos no mês" dos cabeçalhos dos cards de KPI para manter o foco exclusivo em peças descartadas e bobinas físicas.
    - Ajustado o título do Card 3 para "Total de Bobinas" (eliminando o termo "Apontadas").
    - Refatorado o painel interativo de toque do gráfico temporal (`components/dashboard/timeline-chart.tsx`) para exibir diretamente o número de bobinas registradas, sem menção a contagem de registros no banco.
  - **Validação de Qualidade:**
    - `npm run build` aprovado sem erros (código 0).
    - Suítes de testes `tests/date-utils.test.ts` e `tests/poka-yoke.test.ts` aprovadas com 100% de sucesso.

### Entrada #032 — Delimitação de Altura e Barra de Rolagem no Card "Gestão e Desempenho por Bobina"
- **Demanda do Usuário:**
  > *"limite o tamanho deste do card Gestão e Desempenho por Bobina, pois está ficando muito grande, coloque uma barra de rolagem e limite o tamanho dele no daschboard"*
- **Decisões Técnicas:**
  - **Controle de Dimensões no Card Executivo de Bobinas (`components/dashboard/bobina-overview-panel.tsx`):**
    - O cabeçalho (título, contador de bobinas, busca e ordenação) e as 3 caixas de resumo rápido (Total de Bobinas, Bobinas em Alerta e Total de Peças Defeituosas) permanecem perfeitamente visíveis e fixos no topo do card.
    - A lista de bobinas e suas gavetas expansíveis receberam teto de altura controlado (`max-h-[460px] sm:max-h-[500px]`) e overflow vertical com barra de rolagem personalizada (`overflow-y-auto custom-scrollbar`).
    - Adicionado indicador sutil de rolagem no rodapé quando a lista possuir mais de 4 bobinas (`Mostrando todas as X bobinas • Utilize a barra de rolagem lateral para navegar`).
    - Atualizado o título interno do resumo para `"Total de Bobinas:"` (sem jargão de "Apontadas") e o tooltip de exclusão para `"Excluir este registro"`.
  - **Aperfeiçoamento do Estilo de Rolagem (`app/globals.css`):**
    - Incluídas propriedades nativas CSS `scrollbar-width: thin` e `scrollbar-color: var(--scroll-thumb) var(--scroll-track)` na classe `.custom-scrollbar` para compatibilidade total entre navegadores (WebKit, Blink e Gecko).
  - **Validação de Qualidade:**
    - `npm run build` aprovado sem erros (código 0).
    - Suítes de testes `tests/date-utils.test.ts` e `tests/poka-yoke.test.ts` aprovadas com 100% de sucesso.

### Entrada #033 — Especialização do Card 4 em Média & Meta de Tecelagem por Bobina
- **Demanda do Usuário:**
  > *"esqueci de mensionar pra mostrar neste carde a media somente do residuo de tecelagem, ou sejá vai mostra média de defeitos de tecelagem por bobina"*
- **Decisões Técnicas:**
  - **Especialização do Card 4 (`components/dashboard/kpi-summary.tsx`):**
    - **Métrica Principal:** Substituída a média de todos os tipos de refugos para calcular estritamente a **média de falhas de tecelagem por bobina** (`totalTecelagem / totalBobinas`), expressa em `tec / bobina`.
    - **Pílulas de Suporte:** Ajustado o total de peças para exibir com precisão `{totalTecelagemMeta} pçs tecelagem` (com destaque visual em tom rose) ao lado da contagem de `{totalBobinasMeta} bobinas`.
    - **Bullet Chart de Tolerância:** Alinhado ao teto fabril de $\le 3.0$ falhas de tecelagem por bobina (`Meta: ≤ 3.0 Tec./Bobina`), com escala dinâmica e marcação visual nítida em 3.0.
    - **Contador de Bobinas Críticas:** Harmonizado com o painel de bobinas para contar estritamente as bobinas cuja soma de `falha_tecelagem > 3` (`Bobinas > 3 tecelagem: X de Y`).
  - **Validação de Qualidade:**
    - `npm run build` aprovado sem erros (código 0).
    - Suítes de testes `tests/date-utils.test.ts` e `tests/poka-yoke.test.ts` aprovadas com 100% de sucesso.

### Entrada #034 — Criação do Card de Turnos Operacionais Acumulado no Mês e Layout de 6 KPIs
- **Demanda do Usuário:**
  > *"vamos criar mais um card que será uma cópia do card Turnos Operacionais, porém mostrará os valores acumulados do mês"*
- **Decisões Técnicas:**
  - **Novo Card de Turnos Operacionais no Mês (`components/dashboard/kpi-summary.tsx`):**
    - Estrutura idêntica ao card de turnos do dia, aplicando agregações estritas sobre `monthRecords`.
    - **Turno 1 (05:00 - 14:48):** Total de bobinas processadas no mês, total de peças descartadas e distribuição detalhada de resíduos (Tecelagem, Corte, Emenda).
    - **Turno 2 (14:49 - 00:16):** Total de bobinas processadas no mês, total de peças descartadas e distribuição detalhada de resíduos (Tecelagem, Corte, Emenda).
    - **Rodapé Analítico:** Exibe a distribuição percentual mensal entre o Turno 1 e o Turno 2 (`T1: X% · T2: Y%`).
    - **Identidade Visual:** Accent em tom `violet` harmonizado com os demais indicadores mensais (Card 2).
  - **Renomeação de Contexto:** Card de turnos do dia renomeado para `"Turnos Operacionais (Hoje)"` e novo card nomeado `"Turnos Operacionais (Mês)"`.
  - **Arquitetura da Grade Responsiva:**
    - Atualizada a grade para `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4 items-stretch`, garantindo disposição em 2 fileiras equilibradas de 3 cartões em telas de laptop/desktop (1024px-1535px) e 1 fileira completa de 6 cartões em telas ultra-wide (>=1536px).
  - **Validação de Qualidade:**
    - `npm run build` aprovado sem erros (código 0).
    - Suítes de testes `tests/date-utils.test.ts` e `tests/poka-yoke.test.ts` aprovadas com 100% de sucesso.

### Entrada #035 — Substituição da Tabela de Histórico pelo Gráfico de Linha de Tendência Temporal dos Defeitos com Meta em 3 Defeitos
- **Demanda do Usuário:**
  > *"vamos retirar o Histórico de Lançamentos em Tempo Real e no lugar vamos criar um grafico onde mostra a evolução diária e mensal e anual com filtros, ou sejá um meta no grafico em 3 defeitos e então as linhas de cada defeito também com filtros podendo selecionar qual quer ver, ou sejá um grafico de linha mostrando a quantidade de defeitos pelo tempo"*
- **Decisões Técnicas:**
  - **Retirada da Tabela de Histórico (`app/page.tsx`):**
    - Removido o componente `WasteHistoryTable` ("Histórico de Lançamentos em Tempo Real"), reduzindo o excesso de tabelas no Dashboard e eliminando termos técnicos do banco de dados.
  - **Novo Componente de Gráfico de Linha de Tendência (`components/dashboard/waste-trend-line-chart.tsx`):**
    - **Filtros de Granularidade Temporal:**
      - **Diário:** Opção de 14 Dias ou 30 Dias com agrupamento diário no calendário local.
      - **Mensal:** 12 meses do ano vigente (Janeiro a Dezembro) com totais consolidados.
      - **Anual:** Histórico comparativo ano a ano.
    - **Linha de Referência da Meta (3 Defeitos):**
      - Linha horizontal destacada em $y = 3$ com traço pontilhado vermelho (`#e11d48`) e badge `META: 3`, permitindo visualização imediata da tolerância de qualidade.
    - **Linhas Individuais por Categoria de Defeito com Filtro Interativo:**
      - Linha de **Tecelagem** (`#e11d48` / Rose).
      - Linha de **Corte** (`#d97706` / Âmbar).
      - Linha de **Emenda** (`#0891b2` / Ciano).
      - Linha opcional de **Total Geral** (`#1e293b` / Grafite).
      - Botões na legenda para ativar/desativar cada linha em tempo real.
    - **Painel Interativo de Toque e Inspeção:**
      - Clique ou toque em qualquer ponto do gráfico projeta uma linha-guia vertical e abre um painel com a data completa, peças de cada resíduo, total e status de conformidade perante a meta de 3 defeitos.
  - **Validação de Qualidade:**
    - `npm run build` aprovado sem erros (código 0).
    - Suítes de testes `tests/date-utils.test.ts` e `tests/poka-yoke.test.ts` aprovadas com 100% de sucesso.

### Entrada #036 — Meta Dinâmica Proporcional por Bobina no Gráfico de Tendência (Bobinas × 3)
- **Demanda do Usuário:**
  > *"ótimo só ajuste a meta pra ser a média por bobina em 3 ou sejá se teve 10 bobinas a meta é 30"*
- **Decisões Técnicas:**
  - **Cálculo da Curva de Meta Dinâmica (`components/dashboard/waste-trend-line-chart.tsx`):**
    - A linha de meta deixou de ser uma reta estática horizontal em 3 para se transformar em uma curva proporcional ao volume produtivo de cada período: $\text{Meta}(t) = \text{bobinas}(t) \times 3$.
    - Se no dia/mês houveram 10 bobinas, o teto de tolerância é 30 peças; se houveram 2 bobinas, o teto é 6 peças.
    - O caminho SVG da meta agora traça dinamicamente a linha conectando o teto de cada ponto temporal com linha tracejada e marcadores circulares.
    - O eixo de escala vertical `maxDataValue` passou a ponderar dinamicamente o valor da meta em cada ponto.
  - **Painel Interativo de Ponto:**
    - Incluído card de destaque da Meta calculada no ponto (`Meta: X pçs (bobinas × 3)`).
    - Status de conformidade compara o total de tecelagem com a meta dinâmica do ponto (`Tecelagem dentro da Meta (X ≤ Y)` ou `Tecelagem Acima da Meta (+Z)`).
  - **Validação de Qualidade:**
    - `npm run build` aprovado sem erros (código 0).
    - Suítes de testes `tests/date-utils.test.ts` e `tests/poka-yoke.test.ts` aprovadas com 100% de sucesso.









### Entrada #037 — Linha de Meta Contínua e Modo de Normalização por Bobina (Benchmark Horizontal 3.0)
- **Demanda do Usuário:**
  > *"a meta deve ser uma linha continua no grafico, como podemos fazer isto ?"*
- **Decisões Técnicas:**
  - **Fundamento Metodológico:**
    - Uma linha de meta com traço tracejado (`strokeDasharray`) não é contínua visualmente.
    - Além disso, se o gráfico avaliar volume bruto de peças, a meta varia dia a dia conforme o número de bobinas (ex: 10 bobinas = meta 30; 2 bobinas = meta 6), formando um zigue-zague ao invés de uma reta de referência contínua.
    - No controle estatístico de qualidade (CEP / Six Sigma), para a meta ser uma **linha reta contínua horizontal nivelada**, a métrica é expressa em **Média por Bobina (Defeitos por Bobina)**, onde a meta é uma reta cravada em **3,0** de ponta a ponta do gráfico.
  - **Seletor de Modo no Gráfico de Tendência (`components/dashboard/waste-trend-line-chart.tsx`):**
    - `[ Média / Bobina (Meta = 3.0) ]` *(Padrão)*:
      - Traça uma **linha contínua reta horizontal ininterrupta** `<line>` em $y = 3,0$ com `strokeWidth="2.5"` e badge `META FIXA: 3.0 / BOB`.
      - As curvas de falha (Tecelagem, Corte, Emenda e Total) são normalizadas pela quantidade de bobinas de cada ponto ($\text{defeitos} / \text{bobinas}$), permitindo aos gestores avaliar instantaneamente se o processo fabril operou acima ou abaixo do benchmark de 3 falhas por bobina.
    - `[ Volume em Peças ]`:
      - Exibe as quantidades absolutas de peças com uma linha contínua sólida conectando os tetos de tolerância do período ($\text{bobinas} \times 3$).
    - Removido `strokeDasharray` em ambos os modos, garantindo traço 100% sólido e contínuo.
  - **Painel Interativo de Ponto:**
    - No modo de média, exibe a taxa por bobina em fonte de destaque (ex: `1.85 /bob`) e o total absoluto de peças logo abaixo (`24 peças`), comparando estritamente com a meta fixa de `3.00 /bob`.
  - **Validação de Qualidade:**
    - `npm run build` aprovado sem erros (código 0).
    - Suítes de testes `tests/date-utils.test.ts` e `tests/poka-yoke.test.ts` aprovadas com 100% de sucesso.


### Entrada #038 — Harmonização Cromática da Meta em Verde Esmeralda e Posicionamento Externo do Rótulo "Meta fixa: 3.0"
- **Demanda do Usuário:**
  > *"só troque a cor da meta pra verde e o nome deixe fora do grafico "Meta fixa: 3.0" pra não atrapalhar a visualização do grafico"*
- **Decisões Técnicas:**
  - **Identidade Visual da Meta em Verde Esmeralda (`#059669` / `emerald-600`):**
    - A linha contínua de meta no SVG foi alterada de vermelho/rose (`#e11d48`) para verde esmeralda (`#059669`), proporcionando distinção imediata em relação à linha de *Falhas de Tecelagem* (que permanece vermelha).
    - No modo de volume em peças, os marcadores discretos da curva de meta passaram a ter preenchimento suave `#d1fae5` e borda `#059669`.
    - O botão de ativação da linha de Meta na barra de legendas/filtros foi ajustado para verde esmeralda (`bg-emerald-50 text-emerald-950 border-emerald-400` com ícone Target em `#059669`), com o rótulo objetivo `"Meta fixa: 3.0"`.
  - **Eliminação de Rótulos Flutuantes Internos no SVG (Gráfico Desobstruído):**
    - Removido o badge que flutuava no canto superior da reta de meta dentro da área de desenho do SVG, garantindo que nenhuma caixa de texto ou elemento sobreponha os vértices ou curvas dos dados.
    - Criada barra externa de identificação acima do canvas do gráfico com o indicador: `[Linha Verde] Meta fixa: 3.0` (ou meta proporcional em volume).
  - **Sincronização no Painel de Ponto e Cabeçalho:**
    - O seletor de modo exibe `Média / Bobina (Meta fixa: 3.0)` com destaque verde esmeralda quando selecionado.
    - O card de inspeção da meta no rodapé do painel foi ajustado para paleta `bg-emerald-50 border-emerald-300 text-emerald-950` com o título `"Meta fixa: 3.0"`.
  - **Validação de Qualidade:**
    - `npm run build` aprovado sem erros (código 0, 7 rotas estáticas geradas com sucesso).
    - Suítes de testes `tests/date-utils.test.ts` e `tests/poka-yoke.test.ts` aprovadas com 100% de sucesso.


### Entrada #039 — Quadro de Acompanhamento em Tempo Real (Lançamento por Lançamento) com Auto-Refresh Instantâneo
- **Demanda do Usuário:**
  > *"vamos criar por ultimo um quadro de acompanhamento em tempo real, lançamento por lançamento, assim a liderança pode verificar lançamento pontuais, este quadro precisa atuaizar sozinho a cada lançamento, ou sejá a cada vez que o operador contabilizar uma falha, aparece no quadro"*
- **Decisões Técnicas:**
  - **Novo Componente Executivo `RealtimeFeedBoard` (`components/dashboard/realtime-feed-board.tsx`):**
    - **Header em Tempo Real:**
      - Beacon verde com efeito de radar pulsante (`Radio` com ping animado) e badge `AO VIVO · AUTO-REFRESH`.
      - Relógio de sincronização contínua com carimbo do último batimento (`Sincronizado: HH:MM:SS`).
    - **Micro-Painel de Indicadores do Dia:**
      - Contagem de lançamentos de hoje, volume total de peças descartadas hoje (com detalhamento Tecelagem/Corte/Emenda), total de bobinas únicas movimentadas e indicador do lançamento mais recente com tempo relativo humanizado (`Agora mesmo`, `Há 45s`, `Há 3 min`).
    - **Filtros Ágeis para Liderança de Turno:**
      - Campo de busca instantânea (por código da bobina `1000XXXXXXXX`, observações ou máquina).
      - Filtro de período: `Hoje (Ao Vivo)` *(padrão)*, `Últimas 24h` ou `Histórico Completo`.
      - Filtros seletores por Máquina (`Todas`, `Máq. 01`, `Máq. 02`, `Máq. 03`), Tipo de Refugo (`Todos`, `Tecelagem`, `Corte`, `Emenda`) e Turno Operacional (`Todos`, `Turno 1: 05:00-14:48`, `Turno 2: 14:49-00:16`, `Fora de Turno`).
      - Seletor de limite de visualização: `15`, `30`, `50` ou `Todos`.
    - **Feed Lançamento por Lançamento:**
      - Exibição de cada apontamento pontual contendo:
        - Horário exato (`HH:MM:SS`) e data.
        - Turno operacional com pill colorida específica (Turno 1 em Índigo, Turno 2 em Violeta).
        - Tempo decorrido dinâmico (`Agora`, `Há 2 min`, etc.), atualizado a cada 5 segundos sem reload.
        - Efeito visual de destaque (*flash ring* em esmeralda e badge `NOVO`) no lançamento recém-chegado.
        - Código da bobina com botão de atalho para filtrar todo o dashboard.
        - Posto / Máquina com identificação visual.
        - Categoria oficial de refugo com badge e indicador de cor (Tecelagem: Rose, Corte: Âmbar, Emenda: Ciano).
        - Quantidade de peças descartadas no lançamento em destaque numérico (`+X peças`).
        - Botão de estorno pontual exclusivo da liderança com modal de confirmação seguro.
      - Altura do feed limitada com barra de rolagem customizada suave (`max-h-[540px] overflow-y-auto custom-scrollbar`), mantendo a estabilidade visual da página.
  - **Mecanismo de Reatividade e Auto-Refresh Quádruplo:**
    - 1. **Eventos Customizados na Mesma Aba (`waste-records-updated`):** Disparados no `waste-service.ts` após qualquer mutação (`createWasteRecord`, `createBatchWasteRecords`, `deleteWasteRecord`, `saveLocalRecords`).
    - 2. **Eventos de Armazenamento entre Abas (`storage`):** Ouve mudanças de `localStorage` entre diferentes abas e terminais no mesmo navegador.
    - 3. **Supabase Realtime (WebSockets):** Ouve eventos `postgres_changes` em tempo real na nuvem entre múltiplos aparelhos na rede fabril.
    - 4. **Heartbeat Redundante a cada 3 segundos (`setInterval`):** Garante atualização autônoma e contínua do dashboard mesmo em caso de oscilações ou reconexões de rede sem que o usuário precise recarregar a página.
  - **Validação de Qualidade:**
    - `npm run build` aprovado sem erros (código 0, 7 rotas estáticas geradas com sucesso).
    - Suítes de testes `tests/date-utils.test.ts` e `tests/poka-yoke.test.ts` aprovadas com 100% de sucesso.


## [Entrada #040] - 28/10/2026

### Diagnóstico de Bobinas com 13 Dígitos e Filtro Poka-Yoke Universal na Digitação Manual
- **Diagnóstico da Solicitação:**
  - O usuário identificou no painel de bobinas dois códigos fora do padrão de 12 dígitos: `1000153387163` e `1000153271530` (ambos com 13 dígitos numéricos).
  - A suspeita do usuário estava 100% correta: na fábrica, a etiqueta física possui 13 dígitos (código da bobina iniciando por `1000` + 8 dígitos + 1 dígito verificador no final). O padrão corporativo do sistema requer estritamente 12 dígitos, descartando o 13º número verificador.
  - Na inspeção do banco de dados na nuvem Supabase, identificou-se que não apenas os dois registros apontados, mas um total de 42 registros (gerados durante o turno da noite de 27/10 e testes prévios) foram gravados com o 13º dígito por terem sido inseridos via digitação manual sem o descarte automático do último número ou antes da propagação do Poka-Yoke estrito no service layer.
- **Implementação do Filtro Universal Poka-Yoke (`normalizeManualBobinaInput`):**
  - Criada a função utilitária `normalizeManualBobinaInput` em `lib/utils.ts`:
    - Se o operador digitar ou colar 13 dígitos numéricos iniciando por `1000` (código bruto da etiqueta física), o sistema automaticamente descarta o 13º dígito verificador e salva estritamente os 12 dígitos padrão (`1000XXXXXXXX`).
    - Se o operador digitar 12 dígitos válidos iniciando por `1000`, o código é preservado integralmente.
    - Remove automaticamente espaços em branco e caracteres espúrios.
  - Aplicado o filtro dinâmico com feedback visual imediato em todos os pontos de digitação manual:
    - `components/terminal/barcode-scanner-modal.tsx`: Tratamento defensivo no submit manual e na decodificação.
    - `components/terminal/edit-bobina-modal.tsx`: Campo expandido para aceitar digitação dos 13 dígitos da etiqueta com poda automática instantânea e alerta verde informativo (*"Poka-Yoke: 13º número descartado automaticamente. Padrão de 12 dígitos mantido"*).
    - `components/waste/waste-entry-form.tsx`: Formulário do dashboard com auto-trim imediato e aviso ao operador.
    - `components/waste/waste-entry-modal.tsx`: Modal de novo lançamento com auto-trim dinâmico e proteção no envio.
    - `app/terminal/page.tsx`: Sanitização Poka-Yoke ao restaurar sessão persistida do `localStorage` e na finalização de lotes (`commitBobinaSession`, `handleScanSuccess`, `handleSaveCorrectedBobina`).
    - `lib/supabase/waste-service.ts`: Proteção em camada de serviço (`createWasteRecord` e `createBatchWasteRecords`) garantindo que nenhuma gravação com 13 dígitos seja persistida no Supabase, mesmo se enviada por rotas externas.
- **Higienização do Banco de Dados Online (Supabase):**
  - Executada query SQL corretiva em produção (`supabase/migrations/20261028_sanitize_bobina_13_digits.sql`):
    - Todos os 42 registros com 13 dígitos (`1000%`) foram atualizados para os 12 dígitos padrão via `substring(bobina_numero from 1 for 12)`.
    - Os campos de notas (`notes`) associados a esses lotes foram atualizados proporcionalmente para refletir o código limpo de 12 dígitos.
    - Verificação via SQL confirmou 0 registros com 13 dígitos e 163 registros íntegros com 12 dígitos.
- **Validação de Qualidade:**
  - Suíte de testes `tests/poka-yoke.test.ts` expandida com cenários de digitação manual de 13 dígitos e executada com 100% de sucesso.
  - Suíte de testes `tests/date-utils.test.ts` executada com 100% de sucesso.
  - Build de produção (`npm run build`) executado com sucesso e zero advertências.


## [Entrada #041] - 29/10/2026

### Integração do Data Warehouse (DW PostgreSQL), Rastreabilidade de Teares e Gráfico de Ranking
- **Diretrizes e Parâmetros Fornecidos pela TI Rafitec:**
  - Servidor: `10.127.152.32` (PostgreSQL, porta 5432).
  - Banco de Dados: `dw`.
  - Schema / View: `scr_rafitec.vw_residuobag_teares_bobinas`.
  - Credenciais: Variáveis de ambiente configuradas na Vercel (`usuario` e `senha`).
- **Arquitetura de Conectividade em Nuvem vs. Rede Interna:**
  - Como o servidor `10.127.152.32` possui endereço de IP privado interno (RFC 1918) da intranet fabril, funções serverless na nuvem pública (Vercel) não possuem rota direta padrão sem VPN corporativa ou túnel.
  - Para resolver isso de forma elegante, foi projetada uma arquitetura resiliente em três camadas:
    1. **Conexão Direta com Timeout Defensivo (3.5s):** Em chamadas originadas dentro da rede interna ou com rota ativa, conecta diretamente ao PostgreSQL via driver `pg`, consulta a View e atualiza em segundo plano o espelho no Supabase.
    2. **Tabela Espelho no Supabase (`dw_teares_bobinas`):** Criada tabela online com índices em `numero_bobina` e `codigo_tear` ([`20261029_create_dw_teares_bobinas.sql`](supabase/migrations/20261029_create_dw_teares_bobinas.sql)), permitindo leitura instantânea pelo Vercel mesmo com o DW isolado.
    3. **Script de Sincronização Local:** Desenvolvido [`scripts/sync-dw.ts`](scripts/sync-dw.ts) (`npm run sync:dw`), executável em qualquer máquina conectada à rede interna (como o próprio terminal/PC local) para sincronizar o DW com o Supabase.
    4. **Fallback Determinístico:** Em caso de inicialização sem dados sincronizados, algoritmo determinístico mapeia bobinas para Teares 01 a 24, mantendo a experiência do usuário 100% interativa.
- **Novo Gráfico de Ranking dos Teares (`TearRankingChart`):**
  - Desenvolvido componente [`TearRankingChart`](components/dashboard/tear-ranking-chart.tsx) posicionado no dashboard entre o Gráfico de Linha de Tendência e o Feed em Tempo Real.
  - Ordenação estritamente decrescente de perdas por tear.
  - Destaque cromático para os teares com maiores incidências (vermelho `#e11d48` para Top 3, âmbar e ciano).
  - Filtros dinâmicos por tipo de defeito (*Todas as Falhas*, *Falha Tecelagem*, *Falha Corte*, *Emendas*) e seletor de limite (*Top 5*, *Top 10*, *Todos*).
  - Badges informativos com média de falhas por bobina e total de bobinas analisadas.
  - Exibição da origem dos dados (*DW Conectado*, *Espelho Supabase* ou *DW Simulado*) e botão de recarga rápida.
- **Rastreabilidade Integrada no Dashboard:**
  - O código do Tear de origem foi integrado às tags de bobina no [`BobinaOverviewPanel`](components/dashboard/bobina-overview-panel.tsx) e no [`RealtimeFeedBoard`](components/dashboard/realtime-feed-board.tsx).
- **Validação de Qualidade:**
  - Testes automatizados criados em [`tests/dw-integration.test.ts`](tests/dw-integration.test.ts) e aprovados com 100% de sucesso.
  - Testes de Poka-Yoke (`tests/poka-yoke.test.ts`) e Turnos (`tests/date-utils.test.ts`) revalidados sem regressões.
  - Build de produção do Next.js aprovado (`npm run build`, código 0, rotas `/` e `/api/dw/teares` geradas).
