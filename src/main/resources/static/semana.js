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

// Cor fixa de cada curso (tons de lápis de cor; o azul-caneta fica só para o destaque), escolhida pelo id.
// Com mais de 6 cursos, as cores se repetem.
const PALETA = ['#7d8799', '#c99a12', '#3f8f63', '#c0623f', '#7d62b0', '#2f86a6'];
function corDoCurso(id) {
    return PALETA[id % PALETA.length];
}

// O que aconteceu num dia: 'feito' (estudou), 'perdido' (dia passado do curso sem estudo) ou null.
// Só conta como perdido a partir do primeiro registro do curso: antes disso não há histórico.
function situacaoDoDia(dataIso, hojeIso, cursoId, quantidade, inicioIso) {
    if (cursoId == null) return null;
    if (quantidade > 0) return 'feito';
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
    module.exports = { paraIso, inicioDaSemana, diasDaSemana, diasDoMes, percentualMeta, diasAte, corDoCurso, situacaoDoDia, sequencia, resumoDaSemana, PALETA };
}
