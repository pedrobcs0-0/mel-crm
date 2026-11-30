# Mel CRM — instruções permanentes para agentes

Projeto: secretária virtual com IA (WhatsApp) + CRM/painel para o consultório odontológico da Dra. Mel (Cuiabá-MT). Uso exclusivo do consultório (sem multi-tenant). Idioma do produto, código de domínio e comunicação: **português**.

## Papéis
- Pedro é o dono do produto (não técnico). O agente faz toda a execução técnica de forma autônoma e documenta decisões importantes no `DEVLOG.md`.
- Perguntar ao Pedro só sobre: produto/UX, funcionamento do consultório, credenciais/contas, custos, ações irreversíveis, integrações reais, segurança/privacidade/regulação.

## Proibido sem autorização explícita do Pedro
Contratar serviços ou gastar dinheiro · expor ambientes publicamente sem senha · alterar contas reais · conectar o número da Mel · usar dados reais de pacientes · exclusão irreversível de dados · deploy em produção. Não reduzir requisitos de segurança para acelerar.

## Regras de produto (não negociáveis)
- A IA **nunca confirma horário**: cria `appointment_requests` (status `pendente`) para validação humana.
- Conversa assumida por humano ⇒ `ai_enabled=false` até reativação explícita.
- Envio de resultado incerto (ex.: WhatsApp) não é repetido automaticamente sem reconciliação.
- Origem do contato sempre com nível de evidência: `confirmada` (rastreio técnico) > `declarada` (paciente disse) > `inferida` > `desconhecida`. Evidência mais fraca nunca sobrescreve mais forte.
- Controles de consumo: limites diário/mensal na tabela `settings`, teto absoluto `AI_HARD_MONTHLY_CAP_USD` (padrão US$ 10). Toda chamada de IA é registrada em `ai_usage` e checada antes pelo custo de pior caso.
- Simples Dental continua o sistema clínico principal (não tem API). Datafy/EasyCoexistence são candidatos condicionados a validação.
- Sem n8n no núcleo, sem multiagentes, sem banco vetorial.

## Stack
Next.js 15 (App Router) + TypeScript + Tailwind 4 · PostgreSQL via Drizzle ORM (`postgres` driver, `prepare:false` para Neon) · OpenAI GPT-5 mini via `src/lib/ai` (interface `AIProvider`, trocável) · zod · jose (sessão) · lucide-react.

## Estrutura
- `src/db/schema.ts` — tabelas; migrações em `drizzle/` (`npm run db:generate` depois de mudar o schema).
- `src/lib/ai/` — provedores (`openai.ts`, `mock.ts` só para testes), `pricing.ts` (preços por modelo).
- `src/lib/attendant/` — comportamento da atendente:
  - `behavior/protected.ts` — regras críticas PROTEGIDAS (só mudam por código) + contrato de saída.
  - `behavior/defaults.ts` — seções EDITÁVEIS (personalidade, comunicação, estratégia, consultório, diferenciais, procedimentos, objeções, exemplos, instruções). A versão em uso fica em `prompt_sections` (com histórico em `prompt_section_versions`).
  - `behavior/strategies.ts` — estratégias comerciais A/B (sobreposições curtas ao prompt). **Só valem para contatos de teste** (`effectiveStrategy`); paciente real usa sempre a padrão.
  - `response.ts` — JSON Schema da resposta: `analise` (interna) + `mensagens` (0–2) + `acoes` (contato, memória, agendamento, objeção, oportunidade, pendência, transferir). Uma única chamada ao modelo por turno.
  - `prompt.ts` — monta prompt estático (cacheável) + contexto dinâmico do contato no fim.
  - `engine.ts` — turno da IA: trava, orçamento, chamada, aplica ações, dedup de eventos.
  - `improve.ts` — gera PROPOSTAS de melhoria a partir das correções do laboratório (nunca aplica sozinho).
- `src/lib/comercial/` — `catalogo.ts` (tabela de valores do guia + política de divulgação, detecção de valores; sem banco, pode ir para o cliente), `tabela.ts` (carrega/semeia `price_items`), `registro.ts` (momento em que cada valor foi informado → `price_disclosures`), `metricas.ts` (funil até receita, por estratégia/origem/procedimento).
  - Valores `uso_interno`/`confirmar_com_mel` NÃO entram no prompt. O motor revisa cada resposta antes de enviar: valor fora dos divulgáveis, soma ou percentual ⇒ reescrita; se persistir, bloqueia e chama a equipe. Pedido de primeira consulta sem o valor informado ⇒ pede reescrita (e sinaliza o pedido se persistir).
- `src/lib/usage/` — orçamento e relatório.
- `src/app/(app)/` — telas autenticadas; `src/middleware.ts` protege tudo com senha (`APP_PASSWORD`).
- Dados do consultório e valores vêm do guia interno da secretaria (nov/2026). **Valores internos nunca vão para o código/repositório** (só consulta e limpeza, que são divulgáveis): ficam no banco, cadastrados em Ajustes > Tabela de valores. Diferenciais ainda pendentes de validação pela Mel. Endereço, horários e convênio não constam do guia (a IA usa pendência para a equipe).
- Telas: Conversas (laboratório; painel com valores informados, comparecimento, tratamento, satisfação e receita), Resultados (funil real × laboratório, comparação A/B), Ajustes (instruções, tabela de valores, correções, regras protegidas), Consumo.

## Comandos
- `npm run dev` · `npm run build` (roda migrações se houver `DATABASE_URL`) · `npm run lint` · `npm run typecheck`
- `npm test` — unitários + integração (precisa de `DATABASE_URL` apontando para um banco **mel_test**).
- `npm run test:e2e` — navegador desktop+celular com IA simulada (rodar `AI_PROVIDER=mock ALLOW_MOCK_AI=1 npm run build` antes; usar banco descartável).
- `npx tsx scripts/simulate.ts <saida.md> [ids|todos] [estrategias]` — bateria de 18 cenários com a IA REAL e paciente simulado; cenários `ab` rodam em A e B, os demais na padrão (27 conversas, ~US$ 0,60, ~40 min). O paciente simulado avalia o atendimento ao fim. Usar banco descartável (ex. `mel_sim`). Ler o relatório antes de mexer no comportamento.
- Postgres local na nuvem: `/usr/lib/postgresql/16/bin` (initdb/pg_ctl como usuário postgres, socket em /tmp).

## Qualidade
Antes de dar algo por concluído: typecheck, lint, testes, e2e no navegador (desktop e celular), revisão de segurança, commit. Atualizar `DEVLOG.md` ao fim de cada bloco.
