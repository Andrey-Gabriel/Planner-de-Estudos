# Cadastro em etapas: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar a janela de cadastro em três etapas (Curso → Rodízio → Meta), com edição direta pelo ✎.

**Architecture:** Só front-end. O `<dialog>` ganha uma barra de etapas e três seções (`data-etapa="1|2|3"`). O `app.js` guarda `etapaAtual`, `etapaLiberada` e `cursoDaVez`; o modo de edição esconde a barra e mostra só a seção do formulário.

**Tech Stack:** HTML, CSS e JS puros, a API atual e Firefox headless para verificar.

**Spec:** `docs/superpowers/specs/2026-12-05-cadastro-em-etapas-design.md`

## Global Constraints

- Nenhuma mudança em Java ou na API.
- Texto do banco só por `textContent`. Os botões de etapa desativados usam `disabled` (acessível por teclado).
- Verificação: porta 8091 e banco `planner_test`; desligar só o próprio processo.

## Review Focus

1. **Banco sem nenhum curso:** "Usar um curso existente" não aparece, e a etapa 1 só deixa criar.
2. **Erro ao salvar o curso na etapa 1** (progresso acima do total): a etapa 1 não é concluída e o erro aparece dentro da janela.
3. **Marcar um dia que já é de outro curso:** o curso daquele dia é trocado, e a tela principal mostra a troca depois de fechar a janela.
4. **Voltar da etapa 3 para a 1 pela barra e escolher outro curso:** as etapas 2 e 3 passam a usar o curso novo.
5. **Abrir o ✎ de uma meta no meio do assistente:** a janela troca para o modo de edição sem a barra. Ao fechar e abrir "+ Cadastrar" de novo, ela recomeça na etapa 1.

---

### Task 1: Janela de cadastro em etapas

**Files:**
- Modify: `src/main/resources/static/index.html`, `app.css`, `app.js`

**Interfaces:**
- Consumes: `/api/cursos`, `/api/rodizio`, `PUT`/`DELETE /api/rodizio/{dia}`, `POST`/`PUT /api/metas`, e as funções `modoEdicao`, `editarCurso`, `editarMeta` e `acao` do `app.js` atual.
- Produces (em `app.js`): `abrirAssistente()`, `irParaEtapa(n)`, `escolherCurso(id)` (conclui a etapa 1 e libera a 2) e `desenharDiasDoCurso(container, cursoId)` (as caixas de marcar, usadas na etapa 2 e na edição de curso).

- [ ] **Step 1: Escrever o roteiro de verificação** (Firefox headless, como nas verificações anteriores), checando o Review Focus 1 a 5, mais: só a etapa 1 visível ao abrir; criar um curso avança para a 2 com o nome dele no título; marcar terça faz `GET /api/rodizio` ter `"2": id`; "Próximo" mostra a 3 com `cursoId` = id; salvar a meta cria a meta na API.
- [ ] **Step 2: Rodar o roteiro na tela atual.** Esperado: as verificações de etapa falham (`ETAPA…=false`).
- [ ] **Step 3: Implementar** a barra (`<ol class="etapas">` com botões), as três seções, as caixas de dias, a mensagem "✓ Meta criada", o botão Concluir e o modo de edição sem a barra.
- [ ] **Step 4: Rodar o roteiro de novo.** Esperado: tudo `true`. Rodar `node --check`, o `semana.test.js` e o `./mvnw test`, e capturar a etapa 2 em 1200 px e 420 px.
- [ ] **Step 5: Commit** (`feat: cadastro em etapas`).
