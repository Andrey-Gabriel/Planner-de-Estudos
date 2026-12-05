# Histórico, dia perdido e semanas: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Registrar o que foi estudado por dia, mostrar feito/perdido na semana, avisar dia perdido e navegar entre semanas.

**Architecture:** Tabela `registro` + `RegistroRepository`; o PUT de progresso grava a diferença; `GET /api/registros` alimenta o front. No front, `situacaoDoDia` (pura, em `semana.js`) decide feito/perdido; `app.js` ganha deslocamento de semana.

**Tech Stack:** Spring Boot 4, JdbcTemplate, MariaDB, JS puro.

**Spec:** `docs/superpowers/specs/2026-12-05-historico-e-semanas-design.md`

## Global Constraints

- MariaDB: upsert com `ON DUPLICATE KEY UPDATE ... VALUES(...)`.
- Texto do banco só por `textContent`.
- Verificação: porta 8091 e banco `planner_test`; nunca tocar no app da 8080 nem no banco `planner`.

## Review Focus

1. **Corrigir o progresso para menos no mesmo dia:** o registro do dia diminui (pode chegar a 0) e o dia não aparece como "✓ +0".
2. **Curso sem nenhum registro:** nenhum dia dele aparece como perdido.
3. **Excluir um curso com registros:** não dá erro de chave estrangeira.
4. **Semana que atravessa o ano** (28/12 a 03/01) ao navegar: datas e registros certos.
5. **Progresso acima do total:** 400 e nenhum registro gravado.

---

### Task 1: Registro no banco e na API

**Files:**
- Modify: `src/main/resources/schema.sql`, `CursoRepository.java` (excluir), `CursoController.java`
- Create: `repositorio/RegistroRepository.java`, `api/RegistroController.java`
- Test: `repositorio/RegistroRepositoryTest.java`, `api/ApiTest.java`; todos os testes que limpam tabelas passam a apagar `registro` primeiro.

**Interfaces:**
- Produces: `RegistroRepository.somar(long cursoId, LocalDate data, int delta)`, `List<Registro> doPeriodo(LocalDate de, LocalDate ate)`, `Map<Long, LocalDate> inicioPorCurso()`; `record Registro(long cursoId, LocalDate data, int quantidade)`; `GET /api/registros?de&ate` → `{registros, inicio}`; `PUT /api/cursos/{id}/progresso` com `{progresso, data?}`.

- [ ] Testes: `somarAcumulaNoMesmoDia` (+5 e +3 → 8; −2 → 6), `doPeriodoFiltraDatas`, `inicioEhOPrimeiroDia`; API: `progressoGravaRegistroDoDia` (0→12 na data 2026-12-08 → registro 12; 12→10 → 10), `progressoInvalidoNaoGravaRegistro`, `excluirCursoComRegistro` (204).
- [ ] Rodar: falham (não compila).
- [ ] Implementar; rodar `./mvnw test`: tudo passa.
- [ ] Commit `feat: registro diário de estudo na API`.

### Task 2: Tela com histórico, aviso e navegação

**Files:** `semana.js`, `src/test/js/semana.test.js`, `index.html`, `app.css`, `app.js`.

**Interfaces:**
- Consumes: Task 1.
- Produces: `situacaoDoDia(dataIso, hojeIso, cursoId, quantidade, inicioIso)` → `'feito' | 'perdido' | null`.

- [ ] Testes node de `situacaoDoDia`: feito (quantidade > 0), perdido (passado, ≥ início, sem registro), null para hoje/futuro, sem início, antes do início, sem curso, quantidade 0 → perdido.
- [ ] Roteiro headless: semana atual mostra ✓/✗ conforme registros semeados; aviso de perdido; ‹ › mudam o título e "Hoje" volta; salvar progresso grava o registro.
- [ ] Implementar; rodar os dois; capturas 1200 e 420 px.
- [ ] Commit `feat: histórico na semana, aviso de dia perdido e navegação`.
