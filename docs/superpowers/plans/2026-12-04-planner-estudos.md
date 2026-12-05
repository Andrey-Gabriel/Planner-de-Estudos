# Planner de Estudos das Férias Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App que mostra o curso do dia (rodízio fixo por dia da semana), a meta mais próxima com o ritmo por sessão, e avisa quando o prazo de uma meta está chegando.

**Architecture:** Spring Boot expõe uma API REST e serve uma tela web estática. O acesso ao MySQL é feito com `JdbcTemplate` e SQL escrito à mão, porque Andrey já estudou SQL e ainda não estudou JPA. As regras (domínio e cálculo de ritmo) ficam em classes Java simples, sem Spring, para serem testadas sem banco.

**Tech Stack:** Java 21, Spring Boot 3.x (Maven), Spring JDBC (`JdbcTemplate`), MySQL 8.0, JUnit 5, MockMvc, HTML/CSS/JS puro para a tela.

**Spec:** `docs/superpowers/specs/2026-12-04-planner-estudos-design.md`

## Quem faz o quê

Cada tarefa traz uma marca. **[Andrey]** é escrita por ele no IntelliJ, e o Claude só guia com perguntas e esqueletos em pseudocódigo. **[Claude]** é escrita pelo Claude, com código comentado. **[Os dois]** significa que Andrey escreve o SQL ou a regra, e o Claude liga isso ao Spring.

## Global Constraints

- Roda só na máquina de Andrey (sem hospedagem no homelab). Sem login e sem vários usuários.
- Progresso dos cursos é atualizado à mão. Nenhuma integração com Udemy ou com a plataforma da CNH.
- Dia perdido: o app não faz nada e o rodízio segue.
- Banco: **MySQL 8.0**. Aviso de prazo: meta não concluída com prazo em até **3 dias** (valor configurável).
- Pacote base: `br.com.planner`. Dia da semana é `java.time.DayOfWeek`; no banco, o número de `DayOfWeek.getValue()` (1 = segunda … 7 = domingo).
- Rodízio é um curso por dia da semana. Curso ativo sem dia no rodízio fica fora do plano (caso do Desenvolvimento Web).
- Fora deste plano: aviso por Telegram (fase futura, opcional) e replanejamento automático de dias pulados.

## Review Focus

Entradas que a spec implica mas que nenhum requisito testa de forma explícita. Cada linha tem o teste na tarefa dona do código.

1. **Meta com prazo já vencido:** o ritmo devolve tudo o que falta (não divide por zero) e o aviso lista a meta. Teste na Tarefa 2 e na Tarefa 7.
2. **Dia sem curso no rodízio (por exemplo, sábado):** `/api/hoje` responde 200 com `diaLivre = true`, e não erro. Teste na Tarefa 4.
3. **Curso do dia sem nenhuma meta aberta:** `/api/hoje` devolve o curso e `meta = null`. Teste na Tarefa 4.
4. **Progresso negativo ou maior que o total do curso:** é rejeitado (exceção no domínio, 400 na API). Teste nas Tarefas 2 e 5.
5. **Dois cursos no mesmo dia da semana:** o segundo substitui o primeiro (um curso por dia). Teste na Tarefa 3.

---

### Tarefa 1: Projeto, banco e esquema [Os dois]

**Files:**
- Create: `pom.xml`, `docker-compose.yml`, `src/main/resources/application.properties`, `src/test/resources/application-test.properties`
- Create: `src/main/resources/schema.sql` (**[Andrey]**)
- Create: `src/main/java/br/com/planner/PlannerApplication.java`
- Test: `src/test/java/br/com/planner/EsquemaTest.java`

**Interfaces:**
- Produces: tabelas `curso`, `rodizio`, `meta` (colunas abaixo) e um `JdbcTemplate` configurado para os testes das tarefas seguintes.

**Esquema que Andrey modela** (nomes das colunas fixos, para as tarefas seguintes dependerem deles):
- `curso(id_curso, nome, plataforma, unidade, total, progresso, ativo)`
- `rodizio(dia_semana, curso_id)` com `dia_semana` entre 1 e 7 como chave primária, e `curso_id` como chave estrangeira para `curso(id_curso)`
- `meta(id_meta, curso_id, descricao, valor_alvo, data_limite, concluida)` com chave estrangeira para `curso`

- [ ] **Step 1: [Claude] Criar o projeto Maven** com Spring Boot (`web`, `jdbc`, `mysql-connector-j`, `spring-boot-starter-test`), `PlannerApplication` e `docker-compose.yml` com MySQL 8.0 (bancos `planner` e `planner_test`). `git init` e primeiro commit.
- [ ] **Step 2: [Andrey] Escrever `schema.sql`** com `CREATE TABLE IF NOT EXISTS` para as três tabelas, chaves e restrições `CHECK` (`progresso >= 0`, `progresso <= total`, `dia_semana BETWEEN 1 AND 7`).
- [ ] **Step 3: Escrever o teste que falha**: `EsquemaTest.insereCursoEMetaERelacionaPorChave()` insere um curso e uma meta e lê de volta; `EsquemaTest.rejeitaProgressoMaiorQueTotal()` espera `DataIntegrityViolationException`.
- [ ] **Step 4: Rodar:** `docker compose up -d` e depois `mvn test -Dtest=EsquemaTest`. Esperado: o primeiro teste passa só depois do `schema.sql` e o segundo só depois do `CHECK`.
- [ ] **Step 5: Commit** (`feat: projeto base e esquema do banco`).

### Tarefa 2: Domínio e cálculo de ritmo [Andrey]

**Files:**
- Create: `src/main/java/br/com/planner/dominio/Curso.java`, `Meta.java`, `RitmoCalculator.java`
- Test: `src/test/java/br/com/planner/dominio/CursoTest.java`, `MetaTest.java`, `RitmoCalculatorTest.java`

**Interfaces:**
- Produces:
  - `Curso(Long id, String nome, String plataforma, String unidade, int total, int progresso, boolean ativo)`, com getters e `void atualizarProgresso(int novo)`, que lança `IllegalArgumentException` se `novo < 0` ou `novo > total`.
  - `Meta(Long id, Long cursoId, String descricao, int valorAlvo, LocalDate dataLimite, boolean concluida)`, com getters, `boolean estaVencida(LocalDate hoje)` (`dataLimite` antes de `hoje`) e `boolean vencePerto(LocalDate hoje, int dias)` (não concluída e `dataLimite` até `hoje + dias`, incluindo as já vencidas).
  - `static int RitmoCalculator.ritmoPorSessao(int progressoAtual, int valorAlvo, DayOfWeek dia, LocalDate hoje, LocalDate dataLimite)`.

**Regra do ritmo** (decide o que o código não mostra): sessões = quantas datas de `hoje` até `dataLimite`, ambas inclusive, caem em `dia`. Resultado = `ceil((valorAlvo − progressoAtual) / sessões)`. Se `progressoAtual >= valorAlvo`, devolve 0. Se restar trabalho e as sessões forem 0 (prazo vencido ou sem o dia no intervalo), devolve tudo o que falta.

- [ ] **Step 1: Escrever os testes que falham:**
  - `RitmoCalculatorTest.duasTercasAteSabado()`: `hoje = 2026-12-08` (terça), `dataLimite = 2026-12-19`, `dia = TUESDAY`, progresso 0, alvo 10 → `5`.
  - `RitmoCalculatorTest.arredondaParaCima()`: mesmo intervalo, alvo 11 → `6`.
  - `RitmoCalculatorTest.metaJaCumprida()`: progresso 10, alvo 10 → `0`.
  - `RitmoCalculatorTest.prazoVencidoDevolveTudoQueFalta()`: `dataLimite` anterior a `hoje`, progresso 3, alvo 10 → `7`.
  - `CursoTest.rejeitaProgressoNegativoOuAcimaDoTotal()` e `MetaTest.vencePertoIncluiVencidas()`.
- [ ] **Step 2: Rodar** `mvn test -Dtest='CursoTest,MetaTest,RitmoCalculatorTest'`. Esperado: FAIL (classes não existem).
- [ ] **Step 3: Implementar** as três classes com as assinaturas acima. O contador de sessões percorre as datas do intervalo (percorrer dia a dia é suficiente).
- [ ] **Step 4: Rodar de novo.** Esperado: PASS.
- [ ] **Step 5: Commit** (`feat: domínio e cálculo de ritmo por sessão`).

### Tarefa 3: Repositórios com JdbcTemplate [Os dois]

**Files:**
- Create: `src/main/java/br/com/planner/repositorio/CursoRepository.java`, `RodizioRepository.java`, `MetaRepository.java`
- Test: `src/test/java/br/com/planner/repositorio/CursoRepositoryTest.java`, `RodizioRepositoryTest.java`, `MetaRepositoryTest.java`

**Interfaces:**
- Consumes: `Curso`, `Meta` (Tarefa 2) e o esquema (Tarefa 1).
- Produces (classes `@Repository` que recebem `JdbcTemplate` no construtor):
  - `CursoRepository`: `Curso salvar(Curso c)` (devolve com `id`), `Optional<Curso> buscarPorId(long id)`, `List<Curso> listar()`, `void atualizarProgresso(long id, int progresso)`.
  - `RodizioRepository`: `void definir(DayOfWeek dia, long cursoId)` (substitui se o dia já tiver curso), `Optional<Long> cursoDoDia(DayOfWeek dia)`, `Map<DayOfWeek, Long> listar()`, `void limpar(DayOfWeek dia)`.
  - `MetaRepository`: `Meta salvar(Meta m)`, `List<Meta> abertasDoCurso(long cursoId)` (ordenadas por `data_limite`), `List<Meta> abertasAteData(LocalDate limite)` (não concluídas com `data_limite <= limite`), `void concluir(long id)`.

- [ ] **Step 1: Escrever os testes que falham** (cada teste limpa as tabelas antes). Exemplos: `CursoRepositoryTest.salvaEBuscaPorId()`, `RodizioRepositoryTest.segundoCursoNoMesmoDiaSubstituiOPrimeiro()`, `MetaRepositoryTest.abertasDoCursoVemOrdenadasPorPrazo()` e `MetaRepositoryTest.concluidasNaoAparecemComoAbertas()`.
- [ ] **Step 2: Rodar** `mvn test -Dtest='*RepositoryTest'`. Esperado: FAIL.
- [ ] **Step 3: [Andrey] Escrever os SQLs** de cada método (`INSERT`, `SELECT`, `UPDATE`, e `INSERT ... ON DUPLICATE KEY UPDATE` para `definir`). **[Claude]** liga cada SQL ao `JdbcTemplate` (`RowMapper`, chave gerada).
- [ ] **Step 4: Rodar de novo.** Esperado: PASS.
- [ ] **Step 5: Commit** (`feat: repositórios JDBC`).

### Tarefa 4: Serviço do dia [Os dois]

**Files:**
- Create: `src/main/java/br/com/planner/servico/HojeService.java`, `HojeDto.java`
- Test: `src/test/java/br/com/planner/servico/HojeServiceTest.java`

**Interfaces:**
- Consumes: `RodizioRepository.cursoDoDia`, `CursoRepository.buscarPorId`, `MetaRepository.abertasDoCurso`, `RitmoCalculator.ritmoPorSessao`.
- Produces: `record HojeDto(boolean diaLivre, Curso curso, Meta meta, Integer ritmoPorSessao)` e `HojeDto HojeService.hoje(LocalDate data)`.

**Regra:** dia sem curso no rodízio → `diaLivre = true`, resto nulo. Curso do dia sem meta aberta → `curso` preenchido, `meta` e `ritmoPorSessao` nulos. Caso contrário, `meta` é a primeira de `abertasDoCurso` (menor prazo) e o ritmo é calculado com o dia da semana de `data`.

- [ ] **Step 1: Escrever os testes que falham:** `diaSemCursoRetornaDiaLivre()`, `cursoSemMetaAbertaRetornaCursoEMetaNula()`, `retornaMetaMaisProximaERitmo()` (curso no rodízio de terça, duas metas com prazos diferentes, `data = 2026-12-08`, espera a meta de prazo menor e o ritmo da Tarefa 2).
- [ ] **Step 2: Rodar** `mvn test -Dtest=HojeServiceTest`. Esperado: FAIL.
- [ ] **Step 3: [Claude] Implementar** `HojeService` (`@Service`) com a regra acima.
- [ ] **Step 4: Rodar de novo.** Esperado: PASS.
- [ ] **Step 5: Commit** (`feat: serviço do dia`).

### Tarefa 5: API REST [Claude]

**Files:**
- Create: `src/main/java/br/com/planner/api/CursoController.java`, `RodizioController.java`, `MetaController.java`, `HojeController.java`, `TratadorDeErros.java`
- Test: `src/test/java/br/com/planner/api/ApiTest.java` (MockMvc)

**Interfaces:**
- Consumes: repositórios (Tarefa 3) e `HojeService` (Tarefa 4).
- Produces (JSON):
  - `GET /api/cursos`; `POST /api/cursos`; `PUT /api/cursos/{id}/progresso` com `{"progresso": n}`
  - `GET /api/rodizio`; `PUT /api/rodizio/{dia}` com `{"cursoId": n}`, onde `dia` é 1 a 7; `DELETE /api/rodizio/{dia}`
  - `POST /api/metas`; `PUT /api/metas/{id}/concluir`
  - `GET /api/hoje` devolve `HojeDto`; aceita `?data=AAAA-MM-DD` para testes.
  - Regra de erro: `IllegalArgumentException` vira **400** com `{"erro": "..."}`.

- [ ] **Step 1: Escrever os testes que falham:** `progressoAcimaDoTotalDevolve400()`, `hojeSemRodizioDevolve200ComDiaLivre()`, `fluxoCriaCursoDefineRodizioEConsultaHoje()`.
- [ ] **Step 2: Rodar** `mvn test -Dtest=ApiTest`. Esperado: FAIL.
- [ ] **Step 3: Implementar** os controllers e o `@RestControllerAdvice` `TratadorDeErros`.
- [ ] **Step 4: Rodar de novo.** Esperado: PASS.
- [ ] **Step 5: Commit** (`feat: API REST`).

### Tarefa 6: Tela web [Claude]

**Files:**
- Create: `src/main/resources/static/index.html`, `static/app.css`, `static/app.js`

**Interfaces:**
- Consumes: a API da Tarefa 5.
- Produces: duas áreas na mesma página. **Hoje** mostra o curso do dia, a meta mais próxima com a contagem de dias até o prazo e o ritmo ("hoje: ~N aulas"), um botão para atualizar o progresso do curso e um estado "Dia livre". **Planejar** permite cadastrar cursos, definir o rodízio (seg a dom) e criar metas.

- [ ] **Step 1: Montar a página** com as duas áreas, só HTML, CSS e `fetch`, sem framework.
- [ ] **Step 2: Verificar no navegador.** Subir com `mvn spring-boot:run`, abrir `http://localhost:8080`, cadastrar um curso, colocá-lo no rodízio do dia atual e criar uma meta. Esperado: a área Hoje mostra o curso, a meta e o ritmo; num dia sem curso, mostra "Dia livre".
- [ ] **Step 3: Commit** (`feat: tela web`).

### Tarefa 7: Avisos de prazo [Os dois]

**Files:**
- Create: `src/main/java/br/com/planner/servico/AvisoService.java`, `api/AvisoController.java`
- Modify: `static/app.js`, `static/index.html` (faixa de aviso)
- Test: `src/test/java/br/com/planner/servico/AvisoServiceTest.java`

**Interfaces:**
- Consumes: `MetaRepository.abertasAteData`, `Meta.estaVencida`.
- Produces: `List<Meta> AvisoService.avisos(LocalDate hoje, int dias)` (metas abertas com prazo até `hoje + dias`, incluindo as vencidas, ordenadas por prazo) e `GET /api/avisos` (padrão `dias = 3`, configurável por `planner.aviso.dias`).

- [ ] **Step 1: Escrever os testes que falham:** `listaMetaComPrazoEmTresDias()`, `naoListaMetaComPrazoEmQuatroDias()`, `listaMetaVencida()`, `naoListaMetaConcluida()`.
- [ ] **Step 2: Rodar** `mvn test -Dtest=AvisoServiceTest`. Esperado: FAIL.
- [ ] **Step 3: [Andrey] Escrever o SQL** de `abertasAteData` se ainda não estiver pronto; **[Claude]** implementa `AvisoService`, o endpoint e a faixa de aviso (vencidas em destaque).
- [ ] **Step 4: Rodar** `mvn test`. Esperado: tudo PASS.
- [ ] **Step 5: Commit** (`feat: avisos de prazo`).

---

## Autoavaliação

- **Cobertura da spec:** rodízio (T3/T4), metas com data (T3), tela do dia (T6), aviso de prazo (T7), dia perdido só pula (nenhuma tarefa precisa fazer algo, por design), ritmo por sessão (T2), divisão de trabalho (marcas por tarefa). O aviso por Telegram ficou explicitamente fora.
- **Mudança em relação à spec aprovada:** o acesso ao banco passa de Spring Data JPA para `JdbcTemplate`, para Andrey praticar o SQL que já estudou. A spec foi atualizada junto.
- **Consistência de tipos:** `RitmoCalculator.ritmoPorSessao`, `HojeDto`, `abertasAteData` e `Meta.estaVencida` têm a mesma assinatura onde aparecem.
- **Em aberto (spec):** data da prova da CNH, entrada do Dev Web no rodízio e Telegram. Os totais dos cursos (aulas ou módulos) Andrey cadastra pela tela na Tarefa 6.
