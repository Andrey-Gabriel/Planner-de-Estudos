# Visual escuro e edição: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir editar e excluir cursos e metas (API e tela) e trocar o visual pelo layout escuro escolhido por Andrey.

**Architecture:** O Java ganha `atualizar` e `excluir` nos repositórios e cinco endpoints. A exclusão de curso roda numa transação (`@Transactional`). A tela é reescrita: a semana em quadro, os cartões de meta e a janela de cadastro com modo de edição. A cor de cada curso sai de uma função pura em `semana.js`.

**Tech Stack:** Java 21, Spring Boot 4, `JdbcTemplate`, MariaDB, JUnit 5, MockMvc; HTML, CSS e JS puros; fonte Inter em woff2.

**Spec:** `docs/superpowers/specs/2026-12-05-visual-escuro-e-edicao-design.md`

## Global Constraints

- Cores: fundo `#0f1720`, superfícies `#17212b` e `#1e2a36`, bordas `#2a3846`, texto `#e6edf3`, texto secundário `#8b9bab`, botões `#ffb547` com texto `#1a1204`, alertas `#ff6b6b`.
- Fonte Inter servida de `static/fonts/` (sem CDN).
- Nada é apagado sem `confirm()`. A exclusão de curso apaga rodízio, metas e curso juntos, ou não apaga nada.
- Texto do banco entra só por `textContent`.
- Para verificar a tela: porta 8091 e banco `planner_test`, desligando só o próprio processo. Nunca usar `fuser -k 8080`.
- Os SQLs seguem o estilo dos repositórios existentes (constante `private static final String` com um comentário de uma linha).

## Review Focus

1. **Curso que está no rodízio e tem metas é excluído:** rodízio e metas somem junto, e os outros cursos ficam intactos. Teste na Tarefa 1.
2. **Curso editado com o total abaixo do progresso atual:** a API responde 400 e o curso não muda. Teste na Tarefa 1.
3. **Meta editada trocando de curso:** ela sai da lista do curso antigo e aparece na do novo. Teste na Tarefa 2.
4. **O dia selecionado tem um curso que acabou de ser excluído:** a tela recarrega e o dia vira "livre", sem erro. Verificação na Tarefa 3.
5. **Usuário clica em "Cancelar" na confirmação:** nada é apagado e a janela continua aberta. Verificação na Tarefa 3.

---

### Task 1: Editar e excluir curso (API)

**Files:**
- Modify: `src/main/java/br/com/planner/repositorio/CursoRepository.java`, `src/main/java/br/com/planner/api/CursoController.java`
- Test: `src/test/java/br/com/planner/repositorio/CursoRepositoryTest.java`, `src/test/java/br/com/planner/api/ApiTest.java`

**Interfaces:**
- Produces:
  - `void CursoRepository.atualizar(Curso c)`: altera nome, plataforma, unidade, total, progresso e ativo pelo `c.getId()`.
  - `boolean CursoRepository.excluir(long id)`, com `@Transactional`: apaga em ordem o rodízio do curso, as metas e o curso; devolve `false` se o curso não existia.
  - `PUT /api/cursos/{id}` com o mesmo corpo do `POST`: 204; 404 se o id não existe; 400 se o progresso estiver fora de 0..total (validar com a regra do domínio antes de gravar).
  - `DELETE /api/cursos/{id}`: 204 ou 404.

- [ ] **Step 1: Escrever os testes que falham.**
  - `CursoRepositoryTest.atualizaTodosOsCampos()`: salva um curso, chama `atualizar` com outros valores e lê de volta (todos os 6 campos mudaram).
  - `CursoRepositoryTest.excluirApagaRodizioEMetasDoCurso()`: dois cursos; o curso A está no rodízio de terça e tem 2 metas, e o B está na quarta e tem 1 meta. `excluir(A)` → `true`; A não é mais encontrado; terça fica vazia; não restam metas de A; quarta e a meta de B continuam.
  - `CursoRepositoryTest.excluirInexistenteDevolveFalse()`.
  - `ApiTest.editaCurso()`: `PUT` com o nome "Java 21" → 204; `GET /api/cursos` → `$[0].nome == "Java 21"`.
  - `ApiTest.editarComTotalAbaixoDoProgressoDevolve400()`: curso com progresso 112; `PUT` com total 100 → 400 com `$.erro`; o curso continua com total 400.
  - `ApiTest.excluiCursoEDepoisDevolve404()`: `DELETE` → 204; segundo `DELETE` → 404.
- [ ] **Step 2: Rodar** `./mvnw test -Dtest='CursoRepositoryTest,ApiTest'`. Esperado: falha de compilação (os métodos não existem).
- [ ] **Step 3: Implementar.** SQLs: `UPDATE curso SET … WHERE id_curso = ?`; `DELETE FROM rodizio WHERE curso_id = ?`; `DELETE FROM meta WHERE curso_id = ?`; `DELETE FROM curso WHERE id_curso = ?`. O `excluir` devolve `linhas > 0` do último DELETE. O controller usa `NoSuchElementException` para 404, que o `TratadorDeErros` já trata.
- [ ] **Step 4: Rodar** `./mvnw test`. Esperado: tudo passa.
- [ ] **Step 5: Commit** (`feat: editar e excluir curso`).

### Task 2: Listar, editar e excluir meta (API)

**Files:**
- Modify: `src/main/java/br/com/planner/repositorio/MetaRepository.java`, `src/main/java/br/com/planner/api/MetaController.java`
- Test: `src/test/java/br/com/planner/repositorio/MetaRepositoryTest.java`, `src/test/java/br/com/planner/api/ApiTest.java`

**Interfaces:**
- Consumes: `MetaRepository.abertasDoCurso(long)`, que já existe.
- Produces:
  - `boolean MetaRepository.atualizar(Meta m)`: altera curso_id, descricao, valor_alvo e data_limite pelo `m.getId()` (não mexe em `concluida`); devolve `false` se não existia.
  - `boolean MetaRepository.excluir(long id)`.
  - `GET /api/metas?cursoId=N` → `List<Meta>` abertas, por prazo.
  - `PUT /api/metas/{id}` (mesmo corpo do `POST`) → 204 ou 404. `DELETE /api/metas/{id}` → 204 ou 404.

- [ ] **Step 1: Escrever os testes que falham.**
  - `MetaRepositoryTest.atualizarTrocaDeCurso()`: meta no curso A; `atualizar` com o curso B, descrição "nova" e prazo +5 → `abertasDoCurso(A)` vazio; `abertasDoCurso(B)` tem "nova" com o prazo novo.
  - `MetaRepositoryTest.excluirApagaSoAquelaMeta()`.
  - `ApiTest.listaMetasAbertasDoCurso()`: duas metas, uma concluída → `GET /api/metas?cursoId=` tem tamanho 1.
  - `ApiTest.editarMetaInexistenteDevolve404()` e `ApiTest.excluiMeta()` (204 e depois a lista fica vazia).
- [ ] **Step 2: Rodar** `./mvnw test -Dtest='MetaRepositoryTest,ApiTest'`. Esperado: falha de compilação.
- [ ] **Step 3: Implementar** os SQLs `UPDATE meta SET curso_id = ?, descricao = ?, valor_alvo = ?, data_limite = ? WHERE id_meta = ?` e `DELETE FROM meta WHERE id_meta = ?`, e os três endpoints.
- [ ] **Step 4: Rodar** `./mvnw test`. Esperado: tudo passa.
- [ ] **Step 5: Commit** (`feat: listar, editar e excluir meta`).

### Task 3: Tela escura com edição

**Files:**
- Create: `src/main/resources/static/fonts/InterVariable.woff2` (do release oficial rsms/inter, licença OFL junto em `static/fonts/LICENSE.txt`)
- Modify: `src/main/resources/static/semana.js`, `index.html`, `app.css`, `app.js`
- Test: `src/test/js/semana.test.js`

**Interfaces:**
- Consumes: os endpoints das Tarefas 1 e 2, além de `/api/hoje`, `/api/cursos`, `/api/rodizio` e `/api/avisos`.
- Produces: `corDoCurso(id: number) -> string` em `semana.js`, que devolve `PALETA[id % 6]` com `PALETA = ['#4c5fd5', '#2f9e95', '#3d7fb8', '#7b61c9', '#2a9bb5', '#4f8f7a']`.

- [ ] **Step 1: Teste que falha:** `corDoCurso(6) === corDoCurso(0)`, `corDoCurso(1) === '#2f9e95'` e as seis cores diferentes entre si. Rodar `node src/test/js/semana.test.js` → falha.
- [ ] **Step 2: Implementar `corDoCurso`.** Rodar de novo → `OK`.
- [ ] **Step 3: Fonte:** baixar o `InterVariable.woff2` e a licença; `@font-face` em `app.css`; `font-family: 'Inter', system-ui, sans-serif`.
- [ ] **Step 4: Tela principal**, conforme a spec (seções 1 a 5 de "Tela principal"). A cor do curso vai em variáveis CSS por elemento (`style.setProperty('--cor', corDoCurso(id))`). Os cartões de meta usam `GET /api/metas?cursoId=` do curso do dia selecionado.
- [ ] **Step 5: Edição:** a janela tem a lista de cursos com ✎. Os formulários de curso e de meta ganham um modo de edição (`dataset.id` preenchido): título "Editar …", botão "Salvar alterações" (`PUT`) e botão "Excluir" visível, com `confirm()`. Na exclusão de curso, a mensagem diz quantas metas serão apagadas e se o curso está no rodízio. "+ Cadastrar" abre sempre em modo de criação. Fechar a janela limpa o modo de edição.
- [ ] **Step 6: Verificar:** `node --check` nos JS; `node src/test/js/semana.test.js` → OK; `./mvnw test` → tudo passa. Subir na 8091 com o `planner_test`, carregar dados de exemplo e capturar no Firefox headless: (a) a semana com hoje aberto e os cartões; (b) a janela em modo de edição de curso; (c) Review Focus 4, ou seja, excluir o curso do dia pela API e recarregar, com o dia virando "livre"; (d) 420 px de largura. Depois, confirmar que o `planner` não tem linhas criadas por mim.
- [ ] **Step 7: Commit** (`feat: visual escuro e edição de cursos e metas`).
