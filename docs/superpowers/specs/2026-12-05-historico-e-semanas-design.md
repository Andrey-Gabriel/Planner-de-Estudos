# Histórico de estudo, dia perdido e navegação entre semanas: design

## Intenção

Andrey quer saber se está em dia com os estudos. Hoje o app guarda só o progresso total de cada curso, então não dá para ver o que foi feito em cada dia, nem notar um dia perdido, nem olhar outra semana.

## Decidido com Andrey

- **Histórico:** tabela nova `registro (curso, data, quantidade)`. Salvar o progresso de hoje (112 → 125) soma +13 no registro do dia; corrigir para menos subtrai. Só se registra o dia de hoje.
- **Semana:** os dias passados mostram "✓ +N unidade" ou "✗ perdido"; hoje mostra "feito: X de ~ritmo".
- **Aviso:** "Você perdeu quinta (Java COMPLETO). O ritmo foi recalculado: ~13 aulas por sessão."
- **Passado sem histórico:** um dia só conta como perdido a partir do primeiro registro daquele curso.
- **Navegação:** ‹ › ao lado do título e "Hoje" para voltar. Semanas passadas mostram o histórico; as futuras, o plano com o ritmo previsto.
- **Fora do escopo:** "adiantado/atrasado" contra um plano ideal (o app não sabe de onde cada meta começou).
- Claude escreve os SQLs.

## Approaches

1. **Registro por dia, gravado no PUT de progresso (escolhido).** Uma linha por curso e dia; o PUT calcula a diferença e soma. Simples e o front só lê.
2. Guardar cada salvamento como evento (uma linha por clique). Mais detalhe, que ninguém pediu, e o front teria de somar.
3. Calcular no front a diferença entre leituras. Não sobrevive a recarregar a página.

## Decisões do Claude (para revisar)

- `PUT /api/cursos/{id}/progresso` aceita `data` opcional (padrão: hoje no servidor); o front manda a data local dele. O UPDATE do curso e o registro valem juntos (`@Transactional`).
- `GET /api/registros?de=&ate=` devolve `{registros: [{cursoId, data, quantidade}], inicio: {cursoId: primeiraData}}`.
- Editar o curso pelo ✎ (correção) não gera registro.
- Excluir um curso apaga os registros dele.
- "Perdido": dia passado, com curso no rodízio, sem registro positivo, em data igual ou posterior ao primeiro registro do curso. Quantidade ≤ 0 conta como não estudado.
- O aviso de dia perdido só aparece olhando a semana atual. O ritmo citado é o do próximo dia do mesmo curso nesta semana; se não houver, o aviso sai sem o número.
- Semanas passadas usam o rodízio atual para saber o curso do dia (o rodízio não tem histórico).
