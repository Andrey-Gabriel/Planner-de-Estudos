# Resumo, meta alcançada, histórico do rodízio e cores: plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Histórico do rodízio na API; resumo da semana, meta alcançada e paleta B na tela.

**Architecture:** Tabela `rodizio_historico` gravada junto com a `rodizio`; `HojeService` passa a perguntar o curso de uma data. Front: `resumoDaSemana` pura em `semana.js`; troca das variáveis de cor em `app.css`.

**Tech Stack:** Spring Boot 4, JdbcTemplate, MariaDB, JS puro.

**Spec:** `docs/superpowers/specs/2026-12-05-resumo-meta-rodizio-e-cores-design.md`

## Global Constraints

- MariaDB (`VALUES()` no upsert). Texto do banco só por `textContent`.
- Verificação: porta 8091 e `planner_test`; nunca tocar no app da 8080 nem no banco `planner`.

## Review Focus

1. **Trocar o curso de um dia mais de uma vez no mesmo dia:** vale a última; o passado continua com o curso original.
2. **Tirar um dia do rodízio (DELETE):** as semanas passadas continuam mostrando o curso que estava lá.
3. **Excluir um curso que aparece no histórico:** sem erro de chave estrangeira; os dias passados dele ficam livres.
4. **Meta com progresso acima do alvo** (curso já passou do alvo ao criar a meta): mostra alcançada logo.
5. **Semana sem curso nenhum / só dias livres:** o resumo não aparece e nada quebra.

---

### Task 1: Histórico do rodízio

**Files:** `schema.sql`, `RodizioRepository.java`, `CursoRepository.java` (excluir), `HojeService.java`; testes em `RodizioRepositoryTest`, `HojeServiceTest`, limpeza de `rodizio_historico` em todos os testes que limpam tabelas.

**Interfaces:**
- Produces: `RodizioRepository.definir(DayOfWeek, long, LocalDate desde)`, `limpar(DayOfWeek, LocalDate desde)` (as versões sem data usam hoje); `Optional<Long> cursoEm(LocalDate data)`.

- [ ] Testes: `cursoEmUsaORodizioDaEpoca` (Java na terça; troca para CNH em 10/12 → terça 08/12 = Java, terça 15/12 = CNH), `duasTrocasNoMesmoDiaValeAUltima`, `limparGuardaODiaLivre` (passado continua Java, depois livre), `diaNuncaTrocadoUsaORodizioAtual`, `excluirCursoDeixaDiasDoHistoricoLivres`; `HojeServiceTest.diaPassadoUsaORodizioDaEpoca`.
- [ ] Rodar: falham. Implementar. `./mvnw test` passa.
- [ ] Commit `feat: histórico do rodízio`.

### Task 2: Resumo, meta alcançada e cores

**Files:** `semana.js`, `semana.test.js`, `index.html`, `app.css`, `app.js`.

**Interfaces:** Produces `resumoDaSemana(dias)` com `dias = [{curso: {id, nome, unidade} | null, feito, ritmo, situacao}]` → `{ cursos: [{nome, unidade, feito, previsto}], feitos, perdidos }`.

- [ ] Testes node de `resumoDaSemana` (dois cursos; dia livre ignorado; ritmo null conta 0; curso zerado some) e da nova `PALETA`.
- [ ] Roteiro headless: resumo com os números da semana semeada; meta alcançada mostra os dois botões e "Concluir e criar a próxima" abre a etapa 3 com o curso; cores B aplicadas.
- [ ] Implementar; capturas 1200 e 420 px; commit `feat: resumo da semana, meta alcançada e paleta grafite`.
