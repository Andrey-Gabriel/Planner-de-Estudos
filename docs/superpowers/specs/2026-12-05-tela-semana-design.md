# Tela em formato de semana: design

## Intenção

Andrey abriu a tela da Tarefa 6 e não gostou do visual. Ele quer ver a semana como um calendário e saber, para cada dia, o que precisa estudar. O cadastro deve sair da tela principal e abrir por um botão. A mensagem do dia precisa mostrar, aos poucos, quanto ainda falta para terminar a meta.

## Objetivos

- Calendário da semana atual, de segunda a domingo. Cada dia mostra o curso do rodízio e o ritmo daquele dia ("~5 aulas"). Dia sem curso aparece como "livre".
- Hoje fica destacado. Ao clicar em um dia, o detalhe dele aparece embaixo do calendário.
- Detalhe do dia: curso, meta mais próxima com o prazo ("faltam 11 dias"), **barra de progresso da meta** (progresso do curso ÷ valor alvo, por exemplo "112 de 150 aulas") e o ritmo. O dia de hoje mantém "Salvar progresso" e "Concluir meta".
- Um botão **Cadastrar** acima do calendário abre uma janela com a lista de cursos e os formulários de curso, rodízio e meta, que já existem.

## Fora do escopo

- Visão do mês e navegação entre semanas (Andrey pediu os dias da semana).
- Mudanças no Java ou na API.

## Abordagens

1. **Só na tela (escolhida por Andrey).** A página chama `/api/hoje?data=AAAA-MM-DD` para cada um dos 7 dias. Essa resposta já traz curso, meta e ritmo. O Java não muda.
2. **Endpoint `/api/semana`.** Devolve os 7 dias em uma chamada, com teste em Java. Descartada: é código novo sem ganho real em um app local de um único usuário.

## Decisões do Claude (para revisar)

- Nos dias da semana que já passaram, aparece só o curso, em cinza, sem ritmo. Um ritmo calculado a partir de uma data passada engana.
- A barra mede `progresso do curso / valor alvo da meta`, limitada a 100%. Não existe um "ponto de partida" guardado para a meta, então a barra começa do zero do curso.
- A janela de cadastro usa o `<dialog>` nativo do HTML, sem biblioteca. Ela continua aberta depois de salvar, para cadastrar várias coisas seguidas, e fecha pelo botão Fechar ou pela tecla Esc.
- Em tela estreita, o calendário vira uma lista vertical.
- Arquivos alterados: apenas `src/main/resources/static/index.html`, `app.css` e `app.js`.
