# Tela em formato de semana: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar a tela atual por um calendário da semana (segunda a domingo), um detalhe do dia com barra de progresso da meta e uma janela de cadastro aberta por um botão.

**Architecture:** Só arquivos estáticos. A página chama `GET /api/hoje?data=AAAA-MM-DD` para cada um dos 7 dias, além de `/api/cursos` e `/api/rodizio`, que já existem. As contas de data e de porcentagem ficam em `semana.js`, em funções puras, com um teste rodado no Node.

**Tech Stack:** HTML, CSS, JavaScript puro (`fetch`, `<dialog>`) e Node apenas para o teste das funções puras.

**Spec:** `docs/superpowers/specs/2026-12-05-tela-semana-design.md`

## Global Constraints

- Nenhuma mudança em Java ou na API.
- Texto vindo do banco entra sempre por `textContent`, nunca por `innerHTML`.
- Semana de segunda a domingo. Dia sem curso aparece como "livre".
- Dias passados: só o curso, em cinza, sem ritmo.
- Barra: `progresso do curso / valor alvo da meta`, limitada a 100%.

## Review Focus

1. **Domingo como "hoje":** a semana exibida tem que ser a que termina nesse domingo, e não a seguinte (`getDay()` devolve 0 no domingo). Teste na Tarefa 1.
2. **Progresso acima do alvo da meta:** a barra para em 100%, não estoura. Teste na Tarefa 1.
3. **Virada de mês ou ano dentro da semana** (por exemplo, de 28/12 a 03/01): as datas saem certas. Teste na Tarefa 1.
4. **Banco vazio (nenhum curso):** a semana inteira aparece "livre", e a janela de cadastro abre normalmente. Verificação na Tarefa 2.
5. **Erro da API dentro da janela** (por exemplo, progresso acima do total): a mensagem aparece dentro da janela aberta, e não escondida atrás dela. Verificação na Tarefa 2.

---

### Tarefa 1: Funções puras da semana

**Files:**
- Create: `src/main/resources/static/semana.js`
- Test: `src/test/js/semana.test.js`

**Interfaces:**
- Produces, como funções globais no navegador e `module.exports` no Node:
  - `inicioDaSemana(data: Date) -> Date`: a segunda-feira da semana de `data`, à meia-noite local.
  - `diasDaSemana(segunda: Date) -> string[]`: 7 datas `"AAAA-MM-DD"`, de segunda a domingo.
  - `paraIso(data: Date) -> string`: `"AAAA-MM-DD"` pela data local, sem `toISOString` (que usa UTC).
  - `percentualMeta(progresso: number, alvo: number) -> number`: de 0 a 100, inteiro.
  - `diasAte(dataIso: string, hojeIso: string) -> number`: pode ser negativo.

- [ ] **Step 1: Escrever o teste** com `node:assert`:
  - `paraIso(inicioDaSemana(new Date(2026, 11, 8)))` → `"2026-12-07"` (terça → segunda)
  - `paraIso(inicioDaSemana(new Date(2026, 11, 13)))` → `"2026-12-07"` (domingo → segunda anterior)
  - `diasDaSemana(new Date(2026, 11, 28))` → `["2026-12-28", …, "2027-01-03"]`
  - `percentualMeta(112, 150)` → `75`; `percentualMeta(200, 150)` → `100`; `percentualMeta(0, 150)` → `0`
  - `diasAte("2026-12-19", "2026-12-08")` → `11`; `diasAte("2026-12-07", "2026-12-08")` → `-1`
- [ ] **Step 2: Rodar** `node src/test/js/semana.test.js`. Esperado: falha (o arquivo não existe).
- [ ] **Step 3: Implementar `semana.js`.** No final: `if (typeof module !== 'undefined') module.exports = { … }`.
- [ ] **Step 4: Rodar de novo.** Esperado: termina sem erro e imprime `OK`.
- [ ] **Step 5: Commit** (`feat: funções da semana para a tela`).

### Tarefa 2: Calendário, detalhe do dia e janela de cadastro

**Files:**
- Modify: `src/main/resources/static/index.html` (reescrever o corpo), `app.css`, `app.js`

**Interfaces:**
- Consumes: as funções da Tarefa 1; `GET /api/hoje?data=`, `GET /api/cursos`, `GET /api/rodizio`, e os `POST`/`PUT`/`DELETE` que o `app.js` atual já usa.

- [ ] **Step 1: `index.html`:** um cabeçalho com o título da semana ("Semana de 07/12 a 13/12") e o botão **Cadastrar**; uma grade `#semana` com 7 dias; uma seção `#detalhe`; e um `<dialog id="cadastro">` com a tabela de cursos, os formulários de curso e de meta, o rodízio, a caixa de erro e o botão **Fechar**. Carregar `semana.js` antes de `app.js`.
- [ ] **Step 2: `app.js`:** `recarregar()` busca os 7 dias com `Promise.all` e desenha cada dia com o curso e `~N unidade` (sem ritmo nos dias passados; "livre" no dia sem curso). Hoje começa selecionado, e clicar em um dia troca o `#detalhe`. O detalhe mostra o curso, a meta, `textoPrazo`, um `<progress max="100">` com o rótulo "112 de 150 aulas" e o ritmo. "Salvar progresso" e "Concluir meta" aparecem só no detalhe de hoje. Os formulários, o rodízio e o tratamento de erro atuais passam para dentro do `<dialog>`; o erro aparece dentro dele quando ele estiver aberto.
- [ ] **Step 3: `app.css`:** grade de 7 colunas, com hoje destacado, dia selecionado com borda e dias passados em cinza. Abaixo de 700 px, a grade vira uma lista vertical. A barra e a janela seguem as cores atuais.
- [ ] **Step 4: Verificar:** `node --check` nos dois JS; `./mvnw test` continua com 34 testes passando; subir com `./mvnw spring-boot:run` e confirmar 200 em `/`, `/semana.js` e `/app.js`.
- [ ] **Step 5: Verificação no navegador (Andrey):** abrir `http://localhost:8080`, cadastrar um curso pela janela, pôr o curso no rodízio de hoje e criar uma meta. Esperado: o dia de hoje mostra o curso e o ritmo, o detalhe mostra a barra, e progresso acima do total mostra o erro dentro da janela.
- [ ] **Step 6: Commit** (`feat: tela em formato de semana`).
