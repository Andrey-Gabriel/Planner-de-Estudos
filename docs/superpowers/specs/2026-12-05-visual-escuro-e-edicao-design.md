# Visual escuro e edição de cursos e metas: design

## Intenção

Andrey achou a tela atual ruim no todo ("tudo na tela está me incomodando") e pediu um visual novo. Ele também quer corrigir o que cadastrar errado. Hoje cursos e metas só podem ser criados, nunca alterados ou apagados.

## Objetivos

**Visual**, escolhido por Andrey no navegador. É a combinação do quadro da semana da proposta C com os cartões de meta da proposta B.
- Tons escuros e frios: fundo `#0f1720`, superfícies `#17212b` e `#1e2a36`, bordas `#2a3846`, texto `#e6edf3`, texto secundário `#8b9bab`.
- Botões de ação em **âmbar** `#ffb547`, com texto escuro `#1a1204`. Alertas em `#ff6b6b`.
- Fonte **Inter**, salva no projeto (`static/fonts/`) para funcionar sem internet.
- Cada curso tem uma cor fria, tirada de uma paleta fixa pelo id do curso (índigo, verde-azulado, azul-aço, violeta, ciano, verde-ardósia). Não existe campo de cor no cadastro.

**Tela principal**, de cima para baixo:
1. Cabeçalho com "Minha semana", o intervalo de datas e o botão **+ Cadastrar**.
2. Faixa de avisos de prazo, que só aparece quando há aviso. As metas vencidas ficam marcadas em vermelho.
3. Quadro de segunda a domingo. Cada dia tem o fundo escuro tingido com a cor do curso. O dia selecionado (hoje, ao abrir) fica com a coluna larga, preenchida com a cor do curso, mostrando o nome do curso e o ritmo em número grande ("~13 aulas hoje"). Os dias que já passaram ficam apagados. Dias sem curso mostram "livre".
4. "Metas de <curso>": um cartão para **cada meta aberta** do curso do dia selecionado, com borda lateral na cor do curso, título, ✎, "faltam N dias", barra de progresso, "112 de 150 aulas · até 19/12" e o botão **✓ Concluir**. A primeira meta (prazo mais próximo) é a que define o ritmo. Ao lado do título fica "✎ editar curso".
5. Hoje: o campo de progresso com o botão **Salvar**.

**Edição** (opção 1, escolhida por Andrey): o ✎ abre a mesma janela de cadastro, com o formulário do curso ou da meta já preenchido. Os botões viram **Salvar alterações** e **Excluir**. Na janela, a lista de cursos também ganha ✎.

**Exclusão com confirmação** (escolhida por Andrey):
- Excluir uma **meta** pede confirmação.
- Excluir um **curso** pede confirmação com as consequências: "Excluir Java COMPLETO também apaga as 2 metas dele e o tira do rodízio. Continuar?". Depois, apaga tudo de uma vez (rodízio, metas e curso).

## Fora do escopo

- Escolher a cor do curso.
- Ver ou reabrir metas concluídas.
- Desfazer uma exclusão.
- Visão do mês.

## O que não pode acontecer

- Apagar qualquer coisa sem confirmação.
- Exclusão de curso pela metade: o curso apagado, mas metas ou rodízio sobrando, ou o contrário.

## Abordagens consideradas para a edição

1. **Reaproveitar a janela de cadastro (escolhida).** Um formulário só serve para criar e para editar. É menos código, e o visual é o mesmo nos dois casos.
2. **Editar direto no cartão.** Seriam dois formulários para manter, e o curso não tem cartão próprio, então ainda precisaria da janela.

## Mudanças na API (com testes)

| Método | Endereço | Comportamento |
|---|---|---|
| GET | `/api/metas?cursoId=N` | metas abertas do curso, por prazo (usa `abertasDoCurso`) |
| PUT | `/api/cursos/{id}` | altera todos os campos; progresso fora de 0..total → 400; id inexistente → 404 |
| DELETE | `/api/cursos/{id}` | apaga rodízio, metas e curso numa transação; id inexistente → 404 |
| PUT | `/api/metas/{id}` | altera curso, descrição, alvo e prazo; id inexistente → 404 |
| DELETE | `/api/metas/{id}` | apaga a meta; id inexistente → 404 |

Os SQLs novos (UPDATE e DELETE) seguem o padrão da Tarefa 3. Andrey pode escrevê-los, se quiser praticar.

## Decisões do Claude (para revisar)

- A paleta dos cursos é escolhida pelo id do curso: `paleta[id % 6]`. Um curso mantém a cor para sempre, mas dois cursos podem repetir cor se houver mais de 6.
- "✓ Concluir" aparece em qualquer dia. O campo de progresso continua só no dia de hoje.
- A confirmação usa o `confirm()` nativo do navegador. É simples e acessível, mas o visual é o do navegador, não o do app.
- A fonte Inter é baixada uma vez do repositório oficial (rsms/inter) e salva em `static/fonts/`.
