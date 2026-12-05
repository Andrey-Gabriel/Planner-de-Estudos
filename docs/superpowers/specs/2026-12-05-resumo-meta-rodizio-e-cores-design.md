# Resumo da semana, meta alcançada, histórico do rodízio e cores: design

## Intenção

Andrey achou a tela vazia e com "cara de IA" por causa das cores, e escolheu três melhorias: ver de relance se a semana está em dia, ser avisado quando uma meta é alcançada, e não ter o passado reescrito quando muda o rodízio.

## Decidido com Andrey

- **Cores: opção B, "Grafite e laranja".** Cinza neutro sem tom azulado (fundo `#1c1c1c`, superfícies `#262626`/`#2e2e2e`, borda `#3a3a3a`, texto `#ededed`, suave `#9a9a9a`), uma única cor forte: laranja `#ff6a1a` (botão principal e dia aberto). Cursos em tons discretos. Cantos pouco arredondados (4px).
- **Resumo da semana** embaixo do título: "Esta semana: 20 de 34 aulas · 2 dias feitos · 1 perdido"; uma parte por curso quando há mais de um (as unidades diferem).
- **Meta alcançada:** progresso ≥ valor alvo → o card mostra "🎉 Meta alcançada" e o botão "Concluir e criar a próxima" (conclui e abre o cadastro na etapa da meta com o curso), além de "Concluir".
- **Histórico do rodízio:** cada mudança é guardada com a data; uma semana passada usa o rodízio daquela época.
- Claude escreve os SQLs.

## Approaches (histórico do rodízio)

1. **Tabela `rodizio_historico (dia, desde, curso)` ao lado da `rodizio` (escolhido).** A `rodizio` continua sendo "o atual" (nada muda para o cadastro); o histórico só é lido para saber o curso de uma data.
2. Trocar a `rodizio` por uma tabela com vigência. Mexe em tudo que lê o rodízio hoje.
3. Guardar o curso no `registro`. Não resolve os dias perdidos (que não têm registro).

## Decisões do Claude (para revisar)

- Na primeira mudança de um dia, o valor antigo é guardado como válido "desde sempre". Assim o histórico fica certo a partir da primeira troca; dias nunca trocados usam o rodízio atual.
- A mudança vale a partir do dia em que é feita (hoje já usa o curso novo). Várias mudanças no mesmo dia: vale a última.
- Excluir um curso deixa os dias dele no histórico como livres.
- Resumo: "feito" soma os registros dos dias de cada curso na semana; "previsto" soma o ritmo desses dias (dias passados com o ritmo de agora). Curso com previsto e feito zerados não aparece. Semana sem nada: o resumo some.
- Cores dos cursos: tons dessaturados (cinza, mostarda, sálvia, terracota, lilás acinzentado, azul acinzentado). O dia aberto fica sempre laranja; a cor do curso aparece numa faixa no topo do dia e na borda dos cards.
