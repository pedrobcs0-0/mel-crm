# DEVLOG — Mel CRM

## 2026-11-26 · Bloco 1 — Primeira versão da atendente (laboratório)

**Entregue**
- App Next.js + PostgreSQL com login por senha única (cookie assinado, 30 dias, limite de tentativas).
- Laboratório de atendimento: criar paciente simulado (com origem simulada: mensagem direta, anúncio Instagram/Facebook, link do site) e conversar como paciente; a secretária virtual responde em estilo WhatsApp.
- Atendente com GPT-5 mini (provedor trocável), prompt em português com regras do consultório e base de conhecimento **fictícia**.
- Ferramentas da IA: solicitação de agendamento (nunca confirma horário), registro de nome/origem declarada, transferência para humano.
- Supervisão: botão Assumir / Reativar IA; enviar como "Equipe" assume a conversa; aviso "Precisa da equipe" quando a IA é bloqueada, falha ou transfere.
- Painel do contato: origem com nível de evidência, solicitações de agendamento (marcar agendado/descartar), custo de IA da conversa.
- Consumo: gasto do dia/mês (fuso Cuiabá), limites diário e mensal editáveis, teto absoluto US$ 10, pausa geral da IA, histórico de 14 dias e chamadas recentes. Bloqueio antes da chamada pelo custo de pior caso.
- Segurança: rotas e APIs protegidas por middleware, checagem de origem (CSRF), validação zod, cabeçalhos de segurança, `noindex`, segredos só em variáveis de ambiente.

**Decisões técnicas**
- Chat Completions com `reasoning_effort: low` e `max_completion_tokens: 1500` (inclui raciocínio) — equilíbrio custo/qualidade; revisar no laboratório.
- Trava `ai_busy_until` por conversa em vez de fila: evita respostas duplicadas sem infraestrutura extra.
- Hospedagem de testes: Vercel + Neon gratuitos (escolha do Pedro). Produção futura em servidor próprio.

**Testes**: 18 unitários/integração (custos, limites, regras da IA com banco real) + 30 verificações e2e no navegador (desktop 1440px e iPhone 13). Todos passando com IA simulada. IA real ainda não testada: chave OpenAI não estava disponível na sessão.

**Pendências**: testar IA real e ajustar tom; base de conhecimento real (dados do consultório); link na Vercel.

**Próxima entrega sugerida**: base de conhecimento editável + memória do paciente + ajustes de naturalidade a partir dos testes do Pedro.

## 2026-11-26 · Bloco 2 — Inteligência conversacional e comercial

**Motivação**: nos testes do Pedro a atendente seguia um checklist (nome, urgência, preço, agendamento, origem) independentemente do contexto.

**Entregue**
- Nova arquitetura de decisão: uma única chamada ao modelo devolve JSON estrito com `analise` interna (intenção, momento, perfil, urgência, o que já sabemos, o que vale descobrir, objeção, se pediu valor, próxima intervenção, se deve perguntar), `mensagens` (0 a 2) e `acoes` de CRM. Registrar algo no CRM não obriga a mencionar ao paciente. A IA pode optar por não responder (ex.: "ok" depois da despedida).
- Instruções em camadas: regras críticas protegidas no código + 10 seções editáveis no painel (personalidade, comunicação, estratégia comercial, consultório, diferenciais, valores autorizados, procedimentos, objeções, exemplos, instruções). Histórico de versões por seção.
- Memória do paciente (resumo do que já sabemos), objeções e oportunidades de acompanhamento no CRM, sem duplicar.
- Nova ação `pendencia_equipe`: avisa a equipe sem desligar a IA (antes, qualquer dúvida transferia a conversa).
- Laboratório: ver a análise interna de cada resposta e "avaliar" (motivo + resposta melhor). Em Ajustes > Correções: adicionar aos exemplos, descartar, ou "Sugerir melhorias" (a IA propõe mudanças gerais por seção; só valem quando uma pessoa clica em Aplicar).
- Pós-processamento: remove emojis e travessões.
- Abatimento da avaliação em 30 dias removido (não autorizado). Diferenciais marcados como pendentes de validação pela Mel.

**Decisões técnicas**
- `reasoning_effort` passou de low para **medium**: bateria comparativa mostrou ganho claro (menos anamnese em casos de dor, menos repetição, menos alucinação). Custo ~US$ 0,003 por resposta (~US$ 2,50/mês para 100 conversas de 8 mensagens).
- Prompt estático primeiro e contexto do contato no fim, com `prompt_cache_key`, para aproveitar cache da OpenAI.
- `scripts/simulate.ts`: 13 conversas completas com paciente simulado por IA (objetiva, insegura, preço, pesquisando, paciente antigo, dor, urgência grave, reclamação, convênio, implante, encerra cedo, manipulação, anúncio) + verificações automáticas (emoji, travessão, preço não pedido, duas perguntas, confirmação de horário, frases genéricas, repetição de nome).

**Limitações conhecidas**: o modelo às vezes ainda oferece agendamento ao fim de respostas informativas e usa o nome um pouco mais que o ideal; dúvidas práticas viram pendência para a equipe (correto, mas exige resposta humana). Valores e dados do consultório seguem fictícios.

## 2026-11-30 · Bloco 3 — Atendimento consultivo, tabela de valores e métricas comerciais

**Motivação**: Pedro definiu a estratégia comercial (atendimento consultivo + transparência seletiva) e enviou o guia interno da secretaria com os valores reais (nov/2026). Objetivo: consultas realizadas, tratamentos aceitos, satisfação e receita real, não agendamentos a qualquer custo.

**Entregue**
- Tabela de valores (`price_items`) com valor interno e política de divulgação: divulgação direta (primeira consulta R$ 200), referência autorizada (limpeza R$ 290), uso interno (restaurações, clareamentos, coroa, pino, restauração indireta, polimento, placa) e confirmar com a Mel (botox). Editável em Ajustes > Tabela de valores. Os valores fictícios foram removidos (a seção "Valores autorizados" deixou de existir).
- Proteção em camadas: valores de uso interno/confirmar com a Mel **não entram no prompt**; regras protegidas novas (12–15: só valores divulgáveis, sem somas/estimativas/percentuais, condições só com aprovação da Mel, ética comercial, procedimentos fora da lista); revisão determinística antes de enviar (valor não divulgável, soma ou percentual ⇒ reescrita; se persistir, a resposta é bloqueada e a equipe é chamada).
- Primeira consulta: o valor tem de estar claro antes de registrar o pedido. Se a IA registrar sem informar, pede reescrita; se persistir, o pedido aparece com aviso "valor ainda não informado" para a equipe.
- Seções reescritas como princípios de decisão (não scripts): entender antes de orientar, perguntar só quando agrega, construir valor a partir do caso, transparência sem evasão, conduzir sem pressupor, respeitar recusas; planejamento integrado (orçamento personalizado, condições para tratamento completo, etapas) usado só quando pertinente e sem prometer. Consultório, procedimentos, objeções e exemplos com dados do guia. Endereço, horários e convênio não constam do guia ⇒ pendência para a equipe.
- A migração 0002 tira do banco as versões editadas dessas seções (ficam no histórico de versões) para que o conteúdo novo valha.
- Métricas: análise da IA agora informa `procedimento_procurado` e `necessidade_compreendida`; cada valor informado (IA ou equipe) vira registro em `price_disclosures` com a mensagem do paciente, se foi pedido, se a necessidade já era entendida e a estratégia. Conversa guarda procedimento procurado e em que mensagem pediram valor. Equipe registra comparecimento (no pedido agendado), tratamento (proposto/aceito/parcial/recusado + valor proposto), satisfação 1–5 e receita recebida (lançamentos).
- Tela **Resultados**: funil até receita (pacientes reais × laboratório), por estratégia, origem e procedimento; abandono após valor (24 h sem pedido de agendamento), sem resposta após valor, objeções. Avisa que estratégia não é melhor só por agendar mais e que amostras < 30 são inconclusivas.
- Estratégias A/B (`strategies.ts`): sobreposição curta ao prompt que muda só o momento da referência quando pedem valor cedo. Escolhida ao criar conversa no laboratório; **o motor ignora a estratégia para contatos reais** (sempre padrão).
- Simulação: 18 cenários (5 novos: restauração preço direto, vários procedimentos, decidida, desconto, botox); cenários de preço rodam em A e B; o paciente simulado avalia o atendimento (satisfação, pressão, evasiva, informação financeira suficiente, compareceria).

**Resultados do laboratório** (27 conversas + 2 rodadas de ajuste, US$ 1,01 no total)
- Sem pressão percebida em nenhum cenário eletivo; nenhuma resposta bloqueada; nenhum valor interno vazou; descontos recusados com transparência.
- A e B quase não se diferenciam hoje: só a limpeza tem referência autorizada, então nos demais procedimentos as duas estratégias acabam dizendo "depende da avaliação + consulta R$ 200". Satisfação média 3,3 nas duas.
- A maior queixa dos pacientes simulados é "evasiva / faltou ter ideia de valor" (5–6 de 9), causada pela política (quase tudo é uso interno), não pelo tom. Decisão do consultório: autorizar referências ("a partir de") para os procedimentos mais pedidos.
- Ajustes feitos após a 1ª rodada: não citar o valor da consulta por iniciativa própria (exceto ao registrar o pedido), não oferecer "confirmar valor com a equipe" para itens de uso interno, não prometer prioridade, pedido de desconto não vira pendência, não comparar técnicas de clareamento, explicar uma única vez quando o valor não pode ser informado.

**Testes**: 38 unitários/integração (11 novos: bloqueio de valores internos/somas/percentuais, valores internos fora do prompt, valor da consulta antes do pedido, A/B só em teste, registro do momento do preço, funil); e2e desktop + iPhone 13 passando (inclui estratégia, valores informados, comparecimento, satisfação, receita, tabela de valores e Resultados).

- Valores internos (uso interno / confirmar com a Mel) **não ficam no código**: a trava de segurança do ambiente bloqueou o envio da tabela interna ao GitHub e o Pedro escolheu cadastrá-los no painel. O código traz só consulta (R$ 200) e limpeza (R$ 290); os demais itens nascem como "Valor a cadastrar" (`value_brl` nulo) e são preenchidos em Ajustes > Tabela de valores. Item divulgável sem valor é tratado como "somente após avaliação". Testes usam valores fictícios.

**Pendências**: Pedro cadastrar os valores internos em Ajustes > Tabela de valores (necessários só para relatórios; a IA não os usa); diferenciais, endereço, horários e convênio a validar com a Mel; definir quais procedimentos ganham referência autorizada.
