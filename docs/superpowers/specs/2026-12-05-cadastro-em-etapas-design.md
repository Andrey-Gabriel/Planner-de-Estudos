# Cadastro em etapas: design

## Intenção

A janela de cadastro mostra tudo de uma vez: cursos, rodízio e metas. Andrey quer que ela vá por partes e que a etapa seguinte só apareça depois que a anterior for concluída.

## Decidido com Andrey

- **"+ Cadastrar"** abre a etapa 1, com uma barra de etapas no topo: `1 Curso · 2 Rodízio · 3 Meta`.
- **Etapa 1, Curso:** salvar um curso novo conclui a etapa e avança. Se já existe algum curso, há também a opção **"Usar um curso existente"**, que conclui a etapa com o curso escolhido.
- **Etapa 2, Rodízio:** trabalha com o curso escolhido na etapa 1. **"Próximo"** avança.
- **Etapa 3, Meta:** o formulário vem com o curso da etapa 1 já selecionado.
- Na barra, as etapas já liberadas podem ser clicadas para voltar. As que ainda não foram liberadas ficam desativadas.
- **O ✎ (editar)** abre direto o formulário certo, sem a barra de etapas.

## Fora do escopo

Mudanças no Java ou na API.

## Decisões do Claude (para revisar)

- Na etapa 2, o rodízio vira a pergunta "Em quais dias você estuda <curso>?", com uma caixa de marcar por dia, no lugar das 7 listas de seleção. Um dia que já tem outro curso mostra o nome dele ("hoje: CNH"). Marcar esse dia troca o curso, e desmarcar tira o curso do dia. Cada mudança é salva na hora, como já acontecia.
- Na etapa 3, depois de salvar, aparece "✓ Meta criada" e o formulário fica limpo para criar outra. O botão **Concluir** fecha a janela.
- A lista de cursos (com ✎) fica na etapa 1.
- Na edição de um curso pelo ✎, o rodízio do curso aparece abaixo do formulário, com as mesmas caixas de marcar. Assim dá para corrigir os dias sem passar pelas etapas.
- Fechar a janela e abrir de novo volta para a etapa 1.
