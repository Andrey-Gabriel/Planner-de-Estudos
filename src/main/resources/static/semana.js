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

// Cor fixa de cada curso (tons frios), escolhida pelo id. Com mais de 6 cursos, as cores se repetem.
const PALETA = ['#4c5fd5', '#2f9e95', '#3d7fb8', '#7b61c9', '#2a9bb5', '#4f8f7a'];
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

if (typeof module !== 'undefined') {
    module.exports = { paraIso, inicioDaSemana, diasDaSemana, percentualMeta, diasAte, corDoCurso, situacaoDoDia };
}
