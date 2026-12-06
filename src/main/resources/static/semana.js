// Contas de data e de porcentagem da tela, sem DOM, para poderem ser testadas no Node.
// Datas trafegam como texto "AAAA-MM-DD", o mesmo formato da API.

// Data local em "AAAA-MM-DD". Não usa toISOString, que converte para UTC e pode mudar o dia.
function paraIso(data) {
    const dois = n => String(n).padStart(2, '0');
    return `${data.getFullYear()}-${dois(data.getMonth() + 1)}-${dois(data.getDate())}`;
}

// A segunda-feira da semana de `data`. getDay() dá 0 no domingo, por isso o domingo volta 6 dias.
function inicioDaSemana(data) {
    const voltar = (data.getDay() + 6) % 7;
    return new Date(data.getFullYear(), data.getMonth(), data.getDate() - voltar);
}

// As 7 datas de segunda a domingo. O Date ajusta sozinho a virada de mês e de ano.
function diasDaSemana(segunda) {
    return Array.from({ length: 7 }, (_, i) =>
        paraIso(new Date(segunda.getFullYear(), segunda.getMonth(), segunda.getDate() + i)));
}

// Semanas inteiras (segunda a domingo) que cobrem o mês de `data`: 4 a 6 linhas, com dias dos meses vizinhos nas pontas.
function diasDoMes(data) {
    const ultimo = new Date(data.getFullYear(), data.getMonth() + 1, 0);
    const dias = [];
    for (let s = inicioDaSemana(new Date(data.getFullYear(), data.getMonth(), 1)); s <= ultimo;
        s = new Date(s.getFullYear(), s.getMonth(), s.getDate() + 7)) {
        dias.push(...diasDaSemana(s));
    }
    return dias;
}

// Quanto da meta já foi feito, de 0 a 100.
function percentualMeta(progresso, alvo) {
    if (alvo <= 0) return 100;
    return Math.max(0, Math.min(100, Math.round(progresso / alvo * 100)));
}

// Dias de `deIso` até `ateIso` (negativo se já passou). UTC nos dois lados para o horário de verão não atrapalhar.
function diasAte(ateIso, deIso) {
    const utc = iso => {
        const [a, m, d] = iso.split('-').map(Number);
        return Date.UTC(a, m - 1, d);
    };
    return Math.round((utc(ateIso) - utc(deIso)) / 86_400_000);
}

// Cor fixa de cada curso, escolhida pelo id. São variáveis do app.css (um tom para o tema claro e outro
// para o escuro), validadas para daltonismo com a skill de dataviz. Com mais de 6 cursos, as cores se repetem.
const PALETA = Array.from({ length: 6 }, (_, i) => `var(--curso-${i})`);
function corDoCurso(id) {
    return PALETA[id % PALETA.length];
}

// O que aconteceu num dia: 'feito' (estudou), 'folga' (folga planejada, sem estudo),
// 'perdido' (dia passado do curso sem estudo) ou null.
// Só conta como perdido a partir do primeiro registro do curso: antes disso não há histórico.
function situacaoDoDia(dataIso, hojeIso, cursoId, quantidade, inicioIso, folga = false) {
    if (cursoId == null) return null;
    if (quantidade > 0) return 'feito';
    if (folga) return 'folga';
    if (dataIso < hojeIso && inicioIso && dataIso >= inicioIso) return 'perdido';
    return null;
}

// Dias seguidos estudando, contando de trás para frente a partir do último dia da lista (hoje).
// 'feito' soma e 'perdido' interrompe; dias livres, sem meta ou hoje ainda sem estudo (o dia não acabou) só passam.
function sequencia(situacoes) {
    let dias = 0;
    for (let i = situacoes.length - 1; i >= 0 && situacoes[i] !== 'perdido'; i--) {
        if (situacoes[i] === 'feito') dias++;
    }
    return dias;
}

// Quando falta `restante` acabar, no ritmo de `feitoNoPeriodo` a cada `diasDoPeriodo` dias corridos.
// Devolve a data "AAAA-MM-DD", ou null se não houve estudo no período (sem ritmo, não há previsão).
function previsaoTermino(restante, feitoNoPeriodo, diasDoPeriodo, hojeIso) {
    if (restante <= 0) return hojeIso;
    if (feitoNoPeriodo <= 0) return null;
    const dias = Math.ceil(restante / (feitoNoPeriodo / diasDoPeriodo));
    const [a, m, d] = hojeIso.split('-').map(Number);
    return paraIso(new Date(a, m - 1, d + dias));
}

// Tom do dia no mapa de estudo: 0 (nada) a 4 (o máximo daquele curso no período).
function nivelDoDia(feito, maximo) {
    if (feito <= 0 || maximo <= 0) return 0;
    return Math.min(4, Math.ceil(feito / maximo * 4));
}

// A maior sequência de dias estudados no período ('perdido' zera; folga e dia livre só passam).
function maiorSequencia(situacoes) {
    let atual = 0, maior = 0;
    for (const s of situacoes) {
        if (s === 'perdido') atual = 0;
        if (s === 'feito') maior = Math.max(maior, ++atual);
    }
    return maior;
}

// Soma dos registros por semana: as `semanas` semanas que terminam na de `ultimaSegundaIso`, da mais antiga à mais nova.
function somaPorSemana(registros, ultimaSegundaIso, semanas) {
    const [a, m, d] = ultimaSegundaIso.split('-').map(Number);
    const lista = Array.from({ length: semanas }, (_, i) =>
        ({ segunda: paraIso(new Date(a, m - 1, d - 7 * (semanas - 1 - i))), total: 0 }));
    for (const { data, quantidade } of registros) {
        const [ra, rm, rd] = data.split('-').map(Number);
        const item = lista.find(x => x.segunda === paraIso(inicioDaSemana(new Date(ra, rm - 1, rd))));
        if (item) item.total += quantidade;
    }
    return lista;
}

// Números para a tela de estatísticas, a partir dos dias com situação (ordem de data).
// porDiaDaSemana: 0 = segunda ... 6 = domingo. porMes: dias estudados em cada mês, na ordem.
function estatisticas(dias) {
    const porDiaDaSemana = Array.from({ length: 7 }, () => ({ feitos: 0, perdidos: 0 }));
    const porMes = new Map();
    for (const { data, situacao } of dias) {
        const [a, m, d] = data.split('-').map(Number);
        const semana = porDiaDaSemana[(new Date(a, m - 1, d).getDay() + 6) % 7];
        if (situacao === 'feito') semana.feitos++;
        if (situacao === 'perdido') semana.perdidos++;
        porMes.set(data.slice(0, 7), (porMes.get(data.slice(0, 7)) ?? 0) + (situacao === 'feito' ? 1 : 0));
    }
    return {
        porDiaDaSemana,
        porMes: [...porMes].map(([mes, diasEstudados]) => ({ mes, diasEstudados })),
        maiorSequencia: maiorSequencia(dias.map(d => d.situacao)),
    };
}

// Resumo da semana: por curso, quanto foi feito e quanto o ritmo previa; e quantos dias feitos e perdidos.
// Os cursos aparecem na ordem do primeiro dia deles na semana; curso sem nada feito nem previsto fica de fora.
function resumoDaSemana(dias) {
    const porCurso = new Map();
    let feitos = 0, perdidos = 0;
    for (const { curso, feito, ritmo, situacao } of dias) {
        if (!curso) continue;
        if (!porCurso.has(curso.id)) {
            porCurso.set(curso.id, { id: curso.id, nome: curso.nome, unidade: (curso.unidade || 'itens').toLowerCase(), feito: 0, previsto: 0 });
        }
        const c = porCurso.get(curso.id);
        c.feito += Math.max(0, feito);
        c.previsto += ritmo ?? 0;
        if (situacao === 'feito') feitos++;
        if (situacao === 'perdido') perdidos++;
    }
    return { cursos: [...porCurso.values()].filter(c => c.feito || c.previsto), feitos, perdidos };
}

if (typeof module !== 'undefined') {
    module.exports = { paraIso, inicioDaSemana, diasDaSemana, diasDoMes, percentualMeta, diasAte, corDoCurso, situacaoDoDia, sequencia, previsaoTermino, nivelDoDia, maiorSequencia, somaPorSemana, estatisticas, resumoDaSemana, PALETA };
}
