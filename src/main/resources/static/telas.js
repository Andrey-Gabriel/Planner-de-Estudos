// As abas além da semana: Hoje, Cursos (com o rodízio e a página de cada curso), Estatísticas e Ajustes.
// Usa as funções e o `estado` do app.js (carregado antes). Texto do banco entra só por textContent.

// ---------- Abas ----------
// O endereço diz a tela: #semana, #hoje, #cursos, #curso/3, #estatisticas, #ajustes (#rodizio abre Cursos).

const TELAS = {
    semana: async () => {}, // desenhada pelo recarregar() do app.js
    hoje: async () => desenharHoje(),
    cursos: async () => desenharCursos(),
    curso: id => desenharCurso(id),
    estatisticas: () => desenharEstatisticas(),
    rodizio: async () => desenharCursos(), // o rodízio mora na aba Cursos
    ajustes: async () => desenharAjustes(),
};

function telaAtual() {
    const [nome, id] = location.hash.slice(1).split('/');
    return { nome: nome in TELAS ? nome : 'hoje', id: Number(id) };
}

// Mostra a aba do endereço (sem desenhar: no início da página os dados ainda não chegaram).
function mostrarAba() {
    const { nome } = telaAtual();
    const aba = nome === 'curso' || nome === 'rodizio' ? 'cursos' : nome;
    document.querySelectorAll('[data-tela]').forEach(t => { t.hidden = t.dataset.tela !== aba; });
    document.querySelectorAll('.abas a').forEach(a => {
        if (a.getAttribute('href') === `#${aba}`) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
    });
}

async function mostrarTela() {
    mostrarAba();
    const { nome, id } = telaAtual();
    await TELAS[nome](id);
}

window.addEventListener('hashchange', () => {
    mostrarTela().catch(mostrarErro);
    window.scrollTo(0, 0);
});

const unidadeDe = curso => (curso.unidade || 'itens').toLowerCase();

// ---------- Gráfico de barras ----------
// Uma série só (o título diz qual). O valor aparece ao passar o mouse; o maior valor fica escrito
// acima da barra; e uma tabela escondida repete tudo para leitor de tela.
// pontos: [{ rotulo, valor, detalhe, eixo }] — `eixo` é o texto embaixo da barra (vazio para pular).
function graficoDeBarras(titulo, pontos) {
    const figura = el('figure', undefined, 'grafico');
    const maximo = Math.max(...pontos.map(p => p.valor), 0);
    const indiceDoMaior = pontos.findIndex(p => p.valor === maximo && maximo > 0);

    const barras = el('div', undefined, 'barras');
    barras.setAttribute('aria-hidden', 'true');
    barras.append(...pontos.map((p, i) => {
        const coluna = el('div', undefined, 'coluna');
        coluna.title = p.detalhe;
        const barra = el('div', undefined, 'barra');
        barra.style.height = maximo ? `${p.valor / maximo * 100}%` : '0';
        barra.dataset.nivel = nivelDoDia(p.valor, maximo);
        if (i === indiceDoMaior) barra.append(el('span', String(p.rotuloValor ?? p.valor), 'valor-barra'));
        coluna.append(barra, el('span', p.eixo ?? '', 'eixo'));
        return coluna;
    }));

    const tabela = el('table', undefined, 'so-leitor');
    tabela.append(...pontos.map(p => {
        const linha = el('tr');
        linha.append(el('th', p.rotulo), el('td', p.detalhe));
        return linha;
    }));
    figura.append(el('figcaption', titulo), barras, tabela);
    return figura;
}

// Um número grande com uma linha de explicação (as "fichas" do topo de Cursos e Estatísticas).
function ficha(numero, texto) {
    const f = el('div', undefined, 'bloco-placar');
    f.append(el('strong', numero, 'numero-placar'), el('span', texto, 'texto-placar'));
    return f;
}

// ---------- Hoje ----------
// Só o curso do dia, o ritmo, um cronômetro e o registro: para deixar aberta enquanto estuda.

function desenharHoje() {
    const tela = document.getElementById('hoje-conteudo');
    const dia = estado.historico.find(d => d.data === estado.hojeIso);
    const quando = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    const cabecalho = el('p', quando, 'data-hoje');

    if (!dia?.hoje.curso) {
        // Próximo dia com curso no rodízio, a partir de amanhã.
        const hoje = diaDaSemana(estado.hojeIso);
        const proximo = [1, 2, 3, 4, 5, 6, 7].map(n => (hoje + n) % 7).find(i => estado.rodizio[i + 1] != null);
        const texto = proximo == null ? 'Nenhum curso no rodízio ainda. Monte o seu na aba Cursos.'
            : `O próximo estudo é ${DIAS[proximo].toLowerCase()}: ${cursoPorId(estado.rodizio[proximo + 1])?.nome ?? ''}.`;
        tela.replaceChildren(cabecalho, el('h1', 'Hoje é dia livre'), el('p', texto, 'suave'));
        return;
    }

    const { curso, meta, ritmoPorSessao } = dia.hoje;
    const unidade = unidadeDe(curso);
    const foco = el('div', undefined, 'foco-hoje');
    foco.style.setProperty('--cor', corDoCurso(curso.id));
    foco.append(el('h1', curso.nome, 'curso-hoje'));

    if (dia.folga) {
        foco.append(el('p', 'Hoje está marcado como folga.', 'folga-hoje'));
    } else if (meta && ritmoPorSessao > 0) {
        const numero = el('p', undefined, 'ritmo-hoje');
        numero.append(el('strong', String(ritmoPorSessao)), ` ${unidade}`);
        const situacao = dia.feito >= ritmoPorSessao ? `✓ Feito: ${dia.feito} de ${ritmoPorSessao}. Meta do dia cumprida.`
            : dia.feito ? `Feito até agora: ${dia.feito} de ${ritmoPorSessao}.`
            : `Para a meta "${meta.descricao || 'sem descrição'}", até ${formatarData(meta.dataLimite, false)}.`;
        foco.append(numero, el('p', situacao, dia.feito >= ritmoPorSessao ? 'feito-hoje' : 'suave'));
    } else if (meta) {
        foco.append(el('p', '✓ Meta alcançada. Crie a próxima na aba Cursos.', 'feito-hoje'));
    } else {
        foco.append(el('p', 'Este curso não tem meta aberta: sem meta, não há ritmo do dia.', 'suave'));
    }

    const nota = ultimaAnotacao(curso.id, estado.hojeIso);
    const extras = [];
    if (nota) extras.push(el('p', `Na sessão de ${formatarData(nota.data, false)}: ${nota.anotacao}`, 'onde-parou'));
    // Duas colunas: o curso, o ritmo e o registro à esquerda; a sessão (cronômetro) e a sequência à direita.
    const principal = el('div', undefined, 'hoje-principal');
    principal.append(cabecalho, foco, ...extras, formularioDoDia(dia, curso));
    const lado = el('aside', undefined, 'hoje-lado');
    lado.setAttribute('aria-label', 'Sessão');
    const seguidos = estado.sequencia;
    lado.append(cronometro(dia, curso), ficha(String(seguidos), seguidos === 1 ? 'dia seguido estudando' : 'dias seguidos estudando'));
    tela.replaceChildren(principal, lado);
}

// Cronômetro da sessão. Guarda no navegador quando começou e quanto já somou, então sobrevive a recarregar a página.
let relogio = null;
const lerCronometro = () => JSON.parse(localStorage.getItem('cronometro') || '{"inicio":null,"acumulado":0}');
const guardarCronometro = c => localStorage.setItem('cronometro', JSON.stringify(c));

function formatarTempo(ms) {
    const s = Math.floor(ms / 1000);
    const dois = n => String(n).padStart(2, '0');
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return h ? `${h}:${dois(m)}:${dois(s % 60)}` : `${dois(m)}:${dois(s % 60)}`;
}

// Minutos como "45 min" ou "1 h 30 min".
function formatarMinutos(minutos) {
    const h = Math.floor(minutos / 60), m = minutos % 60;
    return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
}

// `dia` e `curso`: o dia de hoje e o curso dele, para salvar o tempo da sessão no curso certo.
function cronometro(dia, curso) {
    const caixa = el('div', undefined, 'cronometro');
    const visor = el('span', '', 'visor');
    visor.setAttribute('role', 'timer');
    const alternar = botao('', 'primario', () => {
        const c = lerCronometro();
        if (c.inicio) guardarCronometro({ inicio: null, acumulado: c.acumulado + Date.now() - c.inicio });
        else guardarCronometro({ inicio: Date.now(), acumulado: c.acumulado });
        atualizar();
    });
    const zerar = botao('Zerar', 'secundario', () => {
        guardarCronometro({ inicio: null, acumulado: 0 });
        atualizar();
    });
    // Pausado e com pelo menos 1 minuto: salva o tempo no dia do curso e zera o cronômetro.
    const minutosDaSessao = () => Math.round(lerCronometro().acumulado / 60_000);
    const salvar = botao('', 'secundario', async () => {
        const minutos = minutosDaSessao();
        // Zera só depois que salvou (num erro o tempo não se perde) e antes do acao() redesenhar a tela.
        await acao(async () => {
            await api('PUT', '/api/sessoes', { cursoId: curso.id, data: estado.hojeIso, minutos });
            guardarCronometro({ inicio: null, acumulado: 0 });
        });
    });
    const total = el('p', '', 'tempo-do-dia');
    function atualizar() {
        const c = lerCronometro();
        visor.textContent = formatarTempo(c.acumulado + (c.inicio ? Date.now() - c.inicio : 0));
        alternar.textContent = c.inicio ? 'Pausar' : c.acumulado ? 'Continuar' : 'Começar sessão';
        zerar.hidden = !c.inicio && !c.acumulado;
        salvar.hidden = c.inicio || minutosDaSessao() < 1;
        salvar.textContent = `Salvar ${formatarMinutos(minutosDaSessao())}`;
        total.textContent = dia.minutos ? `Hoje: ${formatarMinutos(dia.minutos)} de estudo salvos.` : '';
        total.hidden = !dia.minutos;
    }
    clearInterval(relogio);
    relogio = setInterval(() => { if (caixa.isConnected) atualizar(); else clearInterval(relogio); }, 1000);
    atualizar();
    caixa.append(visor, alternar, salvar, zerar, total);
    return caixa;
}

// ---------- Cursos ----------

function desenharCursos() {
    const tela = document.getElementById('tela-cursos');
    const topo = el('header', undefined, 'topo');
    topo.append(el('h1', 'Cursos'), botao('+ Novo curso', 'primario', abrirAssistente));

    if (!estado.cursos.length) {
        tela.replaceChildren(topo, el('p', 'Nenhum curso ainda. Cadastre o primeiro em "+ Novo curso".', 'suave'));
        return;
    }
    const lista = el('div', undefined, 'lista-cartoes-curso');
    lista.append(...estado.cursos.map(curso => {
        const link = el('a', undefined, 'cartao-curso');
        link.href = `#curso/${curso.id}`;
        link.style.setProperty('--cor', corDoCurso(curso.id));
        const fim = curso.progresso < curso.total && previsaoDoCurso(curso.id, curso.total - curso.progresso);
        const barra = el('progress');
        Object.assign(barra, { max: curso.total, value: curso.progresso });
        barra.setAttribute('aria-hidden', 'true');
        link.append(
            el('strong', curso.ativo ? curso.nome : `${curso.nome} (inativo)`, 'nome-curso'),
            el('span', [curso.plataforma, `${curso.progresso} de ${curso.total} ${unidadeDe(curso)}`].filter(Boolean).join(', '), 'suave'),
            barra,
            el('span', curso.progresso >= curso.total ? 'Concluído'
                : fim ? `No seu ritmo, termina em ${dataCurta(fim)}` : 'Sem estudo nas últimas 4 semanas', 'previsao'));
        return link;
    }));
    tela.replaceChildren(topo, lista, ...partesDoRodizio());
}

// Página de um curso: progresso, estudo por semana, metas (abertas e concluídas) e o diário de anotações.
async function desenharCurso(id) {
    const tela = document.getElementById('tela-cursos');
    const { curso, metas, registros, anotacoes } = await api('GET', `/api/cursos/${id}/historico`);
    if (telaAtual().id !== id) return; // já foram para outra página
    const unidade = unidadeDe(curso);

    const voltar = el('a', 'Todos os cursos', 'voltar');
    voltar.href = '#cursos';
    const topo = el('header', undefined, 'topo');
    const titulo = el('div');
    titulo.append(el('h1', curso.nome), el('p', [curso.plataforma, curso.ativo ? '' : 'inativo'].filter(Boolean).join(', '), 'suave'));
    topo.append(titulo, botao('Editar curso', 'secundario', () => editarCurso(curso)));

    const pct = Math.round(curso.progresso / curso.total * 100);
    const fim = curso.progresso < curso.total && previsaoDoCurso(curso.id, curso.total - curso.progresso);
    const fichas = el('div', undefined, 'placar');
    fichas.append(
        ficha(`${pct}%`, `${curso.progresso} de ${curso.total} ${unidade}`),
        ficha(String(registros.length), registros.length === 1 ? 'dia de estudo registrado' : 'dias de estudo registrados'),
        ficha(fim ? dataCurta(fim) : curso.progresso >= curso.total ? '✓' : '—',
            curso.progresso >= curso.total ? 'curso concluído' : fim ? 'previsão de término, no seu ritmo' : 'sem estudo nas últimas 4 semanas'));

    // Estudo por semana nas últimas 26 semanas.
    const semanas = somaPorSemana(registros, paraIso(inicioDaSemana(new Date())), 26);
    const grafico = graficoDeBarras(`${unidade[0].toUpperCase()}${unidade.slice(1)} por semana, últimas 26 semanas`,
        semanas.map((s, i) => ({
            rotulo: `Semana de ${formatarData(s.segunda, false)}`,
            valor: s.total,
            detalhe: `Semana de ${formatarData(s.segunda, false)}: ${s.total} ${unidade}`,
            eixo: i % 4 === 0 || i === semanas.length - 1 ? formatarData(s.segunda, false) : '',
        })));

    const abertas = metas.filter(m => !m.concluido);
    const concluidas = metas.filter(m => m.concluido);
    const secaoMetas = el('section');
    const cabecalhoMetas = el('div', undefined, 'cabecalho-metas');
    cabecalhoMetas.append(el('h2', 'Metas'), botao('+ Nova meta', 'secundario pequeno', () => novaMeta(curso.id)));
    secaoMetas.append(cabecalhoMetas);
    if (abertas.length > 1) secaoMetas.append(linhaDoTempo(abertas, curso));
    if (abertas.length) {
        const cartoes = el('div', undefined, 'cartoes');
        cartoes.append(...abertas.map(m => cartaoDeMeta(m, curso, curso.unidade || 'itens')));
        secaoMetas.append(cartoes);
    } else {
        secaoMetas.append(el('p', 'Nenhuma meta aberta.', 'suave'));
    }
    if (concluidas.length) {
        const lista = el('ul', undefined, 'metas-concluidas');
        lista.append(...concluidas.map(m => el('li',
            `✓ ${m.descricao || 'Meta sem descrição'}: ${m.valorAlvo} ${unidade}, prazo ${formatarData(m.dataLimite)}`)));
        secaoMetas.append(el('h3', 'Concluídas'), lista);
    }

    const diario = el('section');
    diario.append(el('h2', 'Diário'));
    if (anotacoes.length) {
        const lista = el('ol', undefined, 'diario');
        lista.append(...anotacoes.map(a => {
            const item = el('li');
            item.append(el('time', formatarData(a.data)), el('span', a.texto));
            return item;
        }));
        diario.append(lista);
    } else {
        diario.append(el('p', 'Nenhuma anotação ainda. Escreva uma ao registrar o dia, na aba Hoje ou na Semana.', 'suave'));
    }

    tela.replaceChildren(voltar, topo, fichas, grafico, secaoMetas, diario);
}

// ---------- Estatísticas ----------
// O último ano inteiro (52 semanas até esta), numa chamada só.

async function desenharEstatisticas() {
    const tela = document.getElementById('tela-estatisticas');
    if (!tela.hasChildNodes()) tela.append(el('h1', 'Estatísticas'), el('p', 'Carregando o último ano…', 'suave'));
    const segunda = inicioDaSemana(new Date());
    const de = paraIso(new Date(segunda.getFullYear(), segunda.getMonth(), segunda.getDate() - 7 * 51));
    const resposta = await api('GET', `/api/calendario?de=${de}&ate=${estado.hojeIso}`);
    if (telaAtual().nome !== 'estatisticas') return;
    const dias = comSituacao(resposta, estado.hojeIso);
    const { porDiaDaSemana, porMes, maiorSequencia } = estatisticas(dias);

    const feitos = dias.filter(d => d.situacao === 'feito').length;
    const perdidos = dias.filter(d => d.situacao === 'perdido').length;
    const fichas = el('div', undefined, 'placar');
    fichas.append(
        ficha(String(feitos), feitos === 1 ? 'dia de estudo no último ano' : 'dias de estudo no último ano'),
        ficha(feitos + perdidos ? `${Math.round(feitos / (feitos + perdidos) * 100)}%` : '—', 'dos dias de curso cumpridos'),
        ficha(String(maiorSequencia), maiorSequencia === 1 ? 'dia: a maior sequência' : 'dias: a maior sequência'));

    const mapa = el('div', undefined, 'mapa');
    mapa.setAttribute('role', 'group');
    mapa.setAttribute('aria-label', 'O ano, uma coluna por semana');
    desenharMapa(mapa, dias);
    const secaoMapa = el('section', undefined, 'historico historico-ano');
    secaoMapa.append(el('h2', 'O ano'), mapa);

    // Dias cumpridos por dia da semana, em %; e o dia em que você mais perde.
    const taxa = ({ feitos, perdidos }) => feitos + perdidos ? Math.round(feitos / (feitos + perdidos) * 100) : 0;
    const porSemana = graficoDeBarras('Dias cumpridos, por dia da semana', porDiaDaSemana.map((d, i) => ({
        rotulo: DIAS[i], valor: taxa(d), rotuloValor: `${taxa(d)}%`, eixo: CURTOS[i],
        detalhe: d.feitos + d.perdidos ? `${DIAS[i]}: ${d.feitos} de ${d.feitos + d.perdidos} (${taxa(d)}%)` : `${DIAS[i]}: sem dias de curso`,
    })));
    const comCurso = porDiaDaSemana.map((d, i) => ({ ...d, i })).filter(d => d.perdidos);
    const pior = comCurso.sort((a, b) => taxa(a) - taxa(b))[0];
    const dica = pior
        ? el('p', `${DIAS[pior.i]} é o dia que você mais perde: ${pior.perdidos} de ${pior.feitos + pior.perdidos}. Vale pôr um curso mais leve nele, na aba Cursos.`, 'dica')
        : el('p', 'Nenhum dia perdido no último ano.', 'dica');

    const meses = porMes.slice(-12);
    const porMesGrafico = graficoDeBarras('Dias de estudo por mês', meses.map(m => {
        const [a, mm] = m.mes.split('-').map(Number);
        const nome = new Date(a, mm - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
        return { rotulo: `${nome}/${a}`, valor: m.diasEstudados, eixo: nome, detalhe: `${nome}/${a}: ${m.diasEstudados} dias de estudo` };
    }));

    // Média por sessão de cada curso (só dias estudados).
    const porCurso = new Map();
    for (const d of dias) {
        if (d.situacao !== 'feito') continue;
        const c = porCurso.get(d.hoje.curso.id) ?? { curso: d.hoje.curso, sessoes: 0, total: 0 };
        c.sessoes++;
        c.total += d.feito;
        porCurso.set(d.hoje.curso.id, c);
    }
    const tabela = el('table', undefined, 'tabela');
    const cabeca = el('tr');
    cabeca.append(el('th', 'Curso'), el('th', 'Sessões'), el('th', 'Total'), el('th', 'Média por sessão'));
    tabela.append(cabeca, ...[...porCurso.values()].map(({ curso, sessoes, total }) => {
        const linha = el('tr');
        linha.style.setProperty('--cor', corDoCurso(curso.id));
        linha.append(el('td', curso.nome, 'nome-tabela'), el('td', String(sessoes)),
            el('td', `${total} ${unidadeDe(curso)}`), el('td', `${(total / sessoes).toFixed(1).replace('.', ',')} ${unidadeDe(curso)}`));
        return linha;
    }));

    const graficos = el('div', undefined, 'graficos');
    const colunaSemana = el('div');
    colunaSemana.append(porSemana, dica);
    // Tempo de estudo (o cronômetro salvo) por semana, nas últimas 12 semanas.
    const tempo = somaPorSemana(dias.map(d => ({ data: d.data, quantidade: d.minutos })), paraIso(segunda), 12);
    const porTempo = graficoDeBarras('Horas de estudo por semana, salvas pelo cronômetro', tempo.map((s, i) => ({
        rotulo: `Semana de ${formatarData(s.segunda, false)}`,
        valor: s.total,
        rotuloValor: formatarMinutos(s.total),
        detalhe: `Semana de ${formatarData(s.segunda, false)}: ${formatarMinutos(s.total)}`,
        eixo: i % 3 === 0 || i === tempo.length - 1 ? formatarData(s.segunda, false) : '',
    })));
    graficos.append(colunaSemana, porMesGrafico, porTempo);
    tela.replaceChildren(el('h1', 'Estatísticas'), fichas, secaoMapa, graficos,
        el('h2', 'Por curso'), porCurso.size ? tabela : el('p', 'Nenhum dia de estudo no último ano.', 'suave'));
}

// ---------- Rodízio (na aba Cursos) ----------
// A semana em 7 colunas; cada uma escolhe o curso do dia (ou livre). Cada mudança é salva na hora.

function partesDoRodizio() {
    const ativos = estado.cursos.filter(c => c.ativo);
    const hoje = diaDaSemana(estado.hojeIso);
    const grade = el('ol', undefined, 'grade-rodizio');
    grade.append(...DIAS.map((nome, i) => {
        const dia = i + 1;
        const cursoId = estado.rodizio[dia];
        const item = el('li', undefined, 'dia-rodizio');
        if (cursoId != null) item.style.setProperty('--cor', corDoCurso(cursoId));
        else item.classList.add('livre');
        if (i === hoje) item.classList.add('hoje');
        // O cartão mostra o dia e o curso; o select fica por cima, invisível, e abre ao clicar em qualquer ponto.
        const rotulo = el('label');
        const topo = el('span', undefined, 'dia-nome');
        topo.append(el('span', nome), ...(i === hoje ? [el('span', 'hoje', 'marca-hoje')] : []));
        rotulo.append(topo, el('strong', cursoId != null ? cursoPorId(cursoId)?.nome ?? '' : 'Livre', 'curso-escolhido'),
            el('span', 'Trocar', 'trocar'));
        const escolha = el('select');
        escolha.setAttribute('aria-label', nome);
        const livre = el('option', 'Livre');
        livre.value = '';
        escolha.append(livre, ...ativos.map(c => {
            const opcao = el('option', c.nome);
            opcao.value = c.id;
            return opcao;
        }));
        escolha.value = cursoId ?? '';
        escolha.onchange = async () => {
            await acao(() => escolha.value
                ? api('PUT', `/api/rodizio/${dia}`, { cursoId: Number(escolha.value) })
                : api('DELETE', `/api/rodizio/${dia}`));
            document.querySelector(`#tela-cursos [data-dia="${dia}"]`)?.focus(); // a grade foi redesenhada
        };
        escolha.dataset.dia = dia;
        rotulo.append(escolha);
        item.append(rotulo);
        return item;
    }));

    // Sessões por semana de cada curso, para ver o equilíbrio do rodízio.
    const contagem = ativos.map(c => ({ c, n: Object.values(estado.rodizio).filter(id => id === c.id).length }));
    const resumo = el('ul', undefined, 'resumo-rodizio');
    resumo.append(...contagem.map(({ c, n }) => {
        const item = el('li', `${c.nome}: ${n} ${n === 1 ? 'dia' : 'dias'} por semana`);
        item.style.setProperty('--cor', corDoCurso(c.id));
        return item;
    }));
    return [el('h2', 'Rodízio'),
        el('p', 'O curso de cada dia da semana. As mudanças valem a partir de hoje; os dias que já passaram ficam com o curso que tinham.', 'suave'),
        grade, resumo];
}

// ---------- Ajustes ----------

function desenharAjustes() {
    const tema = localStorage.getItem('tema') || 'escuro';
    document.querySelectorAll('#tela-ajustes [data-tema]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tema === tema));
}

document.querySelectorAll('#tela-ajustes [data-tema]').forEach(b => {
    b.onclick = () => {
        localStorage.setItem('tema', b.dataset.tema);
        aplicarTema();
        desenharAjustes();
    };
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', aplicarTema); // vale para o tema 'auto'

document.getElementById('baixar-backup').onclick = async () => {
    try {
        const copia = await api('GET', '/api/backup');
        const link = el('a');
        link.href = URL.createObjectURL(new Blob([JSON.stringify(copia, null, 2)], { type: 'application/json' }));
        link.download = `planner-backup-${estado.hojeIso}.json`;
        link.click();
        URL.revokeObjectURL(link.href);
    } catch (e) {
        mostrarErro(e);
    }
};

document.getElementById('restaurar-backup').onchange = async evento => {
    const arquivo = evento.target.files[0];
    evento.target.value = ''; // permite escolher o mesmo arquivo de novo
    if (!arquivo) return;
    const aviso = document.getElementById('estado-backup');
    aviso.hidden = true;
    let copia;
    try {
        copia = JSON.parse(await arquivo.text());
    } catch {
        mostrarErro(new Error('Esse arquivo não é um backup do planner (não é um JSON válido).'));
        return;
    }
    const cursos = copia.curso?.length ?? 0;
    if (!await confirmar(`Restaurar apaga TODOS os dados atuais e põe no lugar os do arquivo (${cursos} curso(s)). Continuar?`, 'Restaurar')) return;
    if (await acao(() => api('POST', '/api/backup', copia))) {
        aviso.textContent = `✓ Backup restaurado: ${cursos} curso(s).`;
        aviso.hidden = false;
    }
};

mostrarAba();
recarregar().catch(mostrarErro); // busca os dados e desenha a semana e a aba aberta
