// Tela do planner: semana em quadro, metas do dia e janela de cadastro/edição. Só fetch e DOM, sem framework.
// Texto vindo do banco entra sempre por textContent (nunca innerHTML) para não virar HTML.
// As contas de data, porcentagem e cor estão em semana.js.

const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']; // índice + 1 = número da API
const CURTOS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const cadastro = document.getElementById('cadastro');
const formCurso = document.getElementById('form-curso');
const formMeta = document.getElementById('form-meta');

let selecionado = null; // data "AAAA-MM-DD" do dia aberto
let deslocamento = 0; // semanas a partir da atual: -1 = semana passada, 1 = próxima
let visao = localStorage.getItem('visao') === 'mes' ? 'mes' : 'semana'; // 'mes' mostra o mês atual inteiro, sem setas
let estado = { cursos: [], rodizio: {}, dias: [], historico: [], inicio: {}, hojeIso: '', sequencia: 0 }; // última leitura da API

// ---------- Utilitários ----------

// Chama a API; se a resposta for erro, lança Error com a mensagem {"erro": "..."} do servidor.
async function api(metodo, url, corpo) {
    const resposta = await fetch(url, {
        method: metodo,
        headers: corpo ? { 'Content-Type': 'application/json' } : {},
        body: corpo ? JSON.stringify(corpo) : undefined,
    });
    if (!resposta.ok) {
        const dados = await resposta.json().catch(() => ({}));
        throw new Error(dados.erro || `Erro ${resposta.status}`);
    }
    return resposta.status === 204 ? null : resposta.json();
}

// Com a janela aberta, o erro aparece dentro dela; senão, no topo da página.
function mostrarErro(erro) {
    for (const id of ['mensagem', 'mensagem-cadastro']) {
        const caixa = document.getElementById(id);
        const aqui = erro && (id === 'mensagem-cadastro') === cadastro.open;
        caixa.textContent = aqui ? erro.message : '';
        caixa.hidden = !aqui;
        if (aqui) caixa.scrollIntoView({ block: 'nearest' }); // com a janela rolada, o topo pode estar fora de vista
    }
}

// Pergunta antes de excluir, numa janela da própria tela (no lugar do confirm() do navegador).
// Os botões ficam num <form method="dialog">: o clicado vira o returnValue; Esc devolve ''. Resolve true se confirmou.
function confirmar(texto, acaoDoBotao = 'Excluir') {
    const janela = document.getElementById('confirmar');
    document.getElementById('texto-confirmar').textContent = texto;
    document.getElementById('sim-confirmar').textContent = acaoDoBotao;
    janela.returnValue = '';
    janela.showModal();
    document.getElementById('nao-confirmar').focus(); // o padrão seguro: Enter cancela
    return new Promise(resolve => janela.addEventListener('close', () => resolve(janela.returnValue === 'sim'), { once: true }));
}

// Cria um elemento com texto e classe, para montar a tela sem innerHTML.
function el(tag, texto, classe) {
    const e = document.createElement(tag);
    if (texto !== undefined) e.textContent = texto;
    if (classe) e.className = classe;
    return e;
}

function botao(texto, classe, aoClicar, rotulo) {
    const b = el('button', texto, classe);
    b.type = 'button';
    if (rotulo) b.setAttribute('aria-label', rotulo);
    b.onclick = aoClicar;
    return b;
}

// 0 = segunda ... 6 = domingo, a partir de "AAAA-MM-DD".
function diaDaSemana(iso) {
    const [a, m, d] = iso.split('-').map(Number);
    return (new Date(a, m - 1, d).getDay() + 6) % 7;
}

function formatarData(iso, comAno = true) {
    const [a, m, d] = iso.split('-');
    return comAno ? `${d}/${m}/${a}` : `${d}/${m}`;
}

function textoPrazo(dias) {
    if (dias < 0) return `venceu há ${-dias} dia(s)`;
    if (dias === 0) return 'vence hoje';
    return `faltam ${dias} dia(s)`;
}

const cursoPorId = id => estado.cursos.find(c => c.id === id);

// Previsão de quando `restante` acaba, no ritmo do curso nas últimas 4 semanas (dias corridos).
// Curso que começou há pouco usa só os dias desde o primeiro registro (mínimo de 7, para um dia bom não prometer demais).
const JANELA_DO_RITMO = 28;
function previsaoDoCurso(cursoId, restante) {
    const inicio = estado.inicio[cursoId];
    const desdeInicio = inicio ? 1 - diasAte(inicio, estado.hojeIso) : JANELA_DO_RITMO;
    const janela = Math.max(7, Math.min(JANELA_DO_RITMO, desdeInicio));
    const feito = estado.historico
        .filter(d => d.hoje.curso?.id === cursoId && diasAte(d.data, estado.hojeIso) > -janela)
        .reduce((soma, d) => soma + d.feito, 0);
    return previsaoTermino(restante, feito, janela, estado.hojeIso);
}

// Data curta, com o ano só quando não é o ano de hoje.
const dataCurta = iso => formatarData(iso, iso.slice(0, 4) !== estado.hojeIso.slice(0, 4));

// ---------- Avisos de prazo ----------

// Faixa de avisos: dias perdidos desta semana e metas que vencem nos próximos dias (vencidas em vermelho).
// Some se não houver nenhum.
function desenharAvisos(avisos) {
    const area = document.getElementById('avisos');
    area.replaceChildren();

    const segunda = paraIso(inicioDaSemana(new Date()));
    const perdidos = estado.dias.filter(d => d.situacao === 'perdido' && d.data >= segunda);
    if (perdidos.length) {
        const lista = el('ul');
        lista.append(...perdidos.map(({ data, hoje }) => {
            const curso = hoje.curso;
            const nomeDia = DIAS[estado.dias.findIndex(d => d.data === data) % 7].toLowerCase();
            // O ritmo novo é o do próximo dia deste curso na semana (a API já recalcula com o que faltou).
            const proximo = estado.dias.find(d => d.data >= estado.hojeIso && d.hoje.curso?.id === curso.id
                && d.hoje.ritmoPorSessao > 0);
            const ritmo = proximo ? ` O ritmo foi recalculado: ${proximo.hoje.ritmoPorSessao} ${(curso.unidade || 'itens').toLowerCase()} por sessão.` : '';
            return el('li', `Você perdeu ${nomeDia} (${curso.nome}).${ritmo}`, 'vencida');
        }));
        area.append(el('strong', 'Dias perdidos'), lista);
    }

    if (avisos.length) {
        const lista = el('ul');
        lista.append(...avisos.map(m => {
            const dias = diasAte(m.dataLimite, estado.hojeIso);
            return el('li', `${m.descricao || 'Meta sem descrição'} (${cursoPorId(m.cursoId)?.nome ?? ''}): ${textoPrazo(dias)}`,
                dias < 0 ? 'vencida' : undefined);
        }));
        area.append(el('strong', 'Prazos próximos'), lista);
    }
    area.hidden = !area.hasChildNodes();
}

// ---------- Semana ----------

function desenharSemana() {
    const { dias, hojeIso } = estado;
    const mes = visao === 'mes';
    const mesAtual = hojeIso.slice(0, 7); // "AAAA-MM"
    document.getElementById('titulo-semana').textContent = mes
        ? new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })
        : `${formatarData(dias[0].data, false)} – ${formatarData(dias[6].data, false)}`;
    desenharPlacar();

    const grade = document.getElementById('semana');
    grade.classList.toggle('mes', mes);
    grade.style.gridTemplateColumns = mes ? '' : dias.map(d => d.data === selecionado ? '2.3fr' : '1fr').join(' ');

    grade.replaceChildren(...dias.map(({ data, hoje, feito, situacao }, i) => {
        const ehHoje = data === hojeIso;
        const passado = data < hojeIso; // "AAAA-MM-DD" compara certo como texto
        const aberto = data === selecionado;

        const b = el('button', undefined, 'dia');
        b.classList.toggle('passado', passado && !aberto);
        b.classList.toggle('selecionado', aberto);
        b.classList.toggle('livre', hoje.diaLivre);
        b.setAttribute('aria-pressed', aberto);
        if (ehHoje) b.setAttribute('aria-current', 'date');
        if (!hoje.diaLivre) b.style.setProperty('--cor', corDoCurso(hoje.curso.id));

        if (mes) {
            desenharCelulaDoMes(b, data, i, hoje, feito, situacao, passado);
            b.classList.toggle('fora', data.slice(0, 7) !== mesAtual);
        } else {
            const nome = el('span', aberto ? `${DIAS[i]} ${data.slice(8)}` : `${CURTOS[i]} ${data.slice(8)}`, 'nome-dia');
            if (ehHoje) nome.append(' ', el('span', 'hoje', 'marca-hoje'));
            b.append(nome);
        }

        if (!mes && hoje.diaLivre) {
            b.append(el('span', 'livre', 'curso-dia'));
        } else if (!mes) {
            const unidade = (hoje.curso.unidade || 'itens').toLowerCase();
            b.append(el('span', hoje.curso.nome, 'curso-dia'));
            const mostraRitmo = !passado && hoje.meta && situacao !== 'folga';
            if (situacao === 'feito') {
                const meta = ehHoje && hoje.ritmoPorSessao > 0 ? ` de ${hoje.ritmoPorSessao}` : '';
                b.append(el('span', ehHoje ? `✓ feito: ${feito}${meta} ${unidade}` : `✓ ${feito} ${unidade}`, 'feito'));
            } else if (situacao === 'perdido') {
                b.append(el('span', 'perdido', 'perdido'));
            } else if (situacao === 'folga') {
                b.append(el('span', 'folga', 'folga-dia'));
            }
            if (!passado && !hoje.meta) {
                b.append(el('span', 'sem meta', 'sem-meta'));
            } else if (aberto && mostraRitmo) {
                // Ex.: "8 aulas" em destaque e, embaixo, de qual meta é: "meta de 12/12".
                const numero = el('span', undefined, 'numero');
                if (hoje.ritmoPorSessao > 0) {
                    numero.append(String(hoje.ritmoPorSessao), el('span', ` ${unidade}`, 'unidade-numero'));
                } else {
                    numero.append('✓');
                }
                b.append(numero,
                    el('span', hoje.ritmoPorSessao > 0
                        ? `meta de ${formatarData(hoje.meta.dataLimite, false)}`
                        : 'meta alcançada'),
                    el('span', `${hoje.curso.progresso} de ${hoje.curso.total} no curso`, 'rodape-dia'));
            } else if (mostraRitmo && hoje.ritmoPorSessao > 0) {
                b.append(el('span', `${hoje.ritmoPorSessao} ${unidade}`, 'ritmo-dia'));
            }
        }

        b.onclick = () => {
            selecionado = data;
            desenharSemana();
            desenharDetalhe().catch(mostrarErro);
            // redesenhar troca os botões; devolve o foco ao dia clicado para quem usa teclado
            document.querySelector('.dia.selecionado').focus();
        };
        const item = el('li');
        item.append(b);
        return item;
    }));
}

// Célula compacta do mês: número do dia, curso, ✓/✗ e o ritmo dos dias que ainda vêm.
function desenharCelulaDoMes(b, data, i, hoje, feito, situacao, passado) {
    const curso = hoje.diaLivre ? 'livre' : hoje.curso.nome;
    b.setAttribute('aria-label', `${DIAS[i % 7]}, ${formatarData(data, false)}: ${curso}`);
    b.append(el('span', String(Number(data.slice(8))), 'num-dia'), el('span', curso, 'curso-dia'));
    if (situacao === 'feito') b.append(el('span', `✓ ${feito}`, 'feito'));
    if (situacao === 'perdido') b.append(el('span', 'perdido', 'perdido'));
    if (situacao === 'folga') b.append(el('span', 'folga', 'folga-dia'));
    // Só nesta semana: mais adiante o ritmo é calculado como se nada fosse feito até lá e só cresce.
    const nestaSemana = diasAte(data, paraIso(inicioDaSemana(new Date()))) < 7;
    if (!passado && nestaSemana && !hoje.diaLivre && !hoje.meta) {
        b.append(el('span', 'sem meta', 'sem-meta'));
    } else if (!passado && nestaSemana && !situacao && hoje.meta && hoje.ritmoPorSessao > 0) {
        b.append(el('span', `${hoje.ritmoPorSessao} ${(hoje.curso.unidade || 'itens').toLowerCase()}`, 'ritmo-dia'));
    }
}

// Placar do topo: dias seguidos, dias cumpridos no período e quanto foi feito de cada curso.
function desenharPlacar() {
    const mes = visao === 'mes';
    // No mês, os dias dos meses vizinhos (nas pontas da grade) ficam fora da conta.
    const dias = mes ? estado.dias.filter(d => d.data.slice(0, 7) === estado.hojeIso.slice(0, 7)) : estado.dias;
    const { cursos, feitos, perdidos } = resumoDaSemana(dias.map(d => ({
        curso: d.hoje.curso, feito: d.feito, ritmo: d.hoje.ritmoPorSessao, situacao: d.situacao,
    })));
    // Numa semana já passada, o previsto (calculado com o progresso de agora) não faz sentido: só o feito.
    // No mês também não: o previsto dos dias futuros supõe que nada será feito até lá.
    const soFeito = deslocamento < 0 || mes;
    const periodo = mes ? 'neste mês' : deslocamento === 0 ? 'nesta semana' : 'na semana';

    const bloco = (numero, texto, classe) => {
        const b = el('div', undefined, `bloco-placar ${classe}`);
        b.append(el('strong', numero, 'numero-placar'), el('span', texto, 'texto-placar'));
        return b;
    };
    const seguidos = estado.sequencia;
    const numeros = [
        bloco(String(seguidos), seguidos === 1 ? 'dia seguido estudando' : 'dias seguidos estudando',
            seguidos ? 'sequencia acesa' : 'sequencia'),
    ];
    if (deslocamento <= 0) { // semana futura ainda não tem dia cumprido
        numeros.push(bloco(String(feitos), `de ${feitos + perdidos} ${feitos + perdidos === 1 ? 'dia cumprido' : 'dias cumpridos'} ${periodo}`, 'cumpridos'));
    }
    document.getElementById('numeros').replaceChildren(...numeros);

    const blocos = [];
    for (const c of cursos) {
        // Sem previsto (meta alcançada ou sem meta), "de 0" não diz nada: só o feito.
        const b = bloco(String(c.feito), soFeito || !c.previsto ? `${c.unidade} ${periodo}` : `de ${c.previsto} ${c.unidade} ${periodo}`, 'curso-placar');
        b.style.setProperty('--cor', corDoCurso(c.id));
        const nome = el('span', undefined, 'nome-placar');
        nome.append(el('span', undefined, 'cor-curso'), c.nome);
        b.prepend(nome);
        const curso = cursoPorId(c.id);
        const fim = curso && previsaoDoCurso(c.id, curso.total - curso.progresso);
        if (!soFeito && c.previsto > 0) {
            const barra = el('progress');
            Object.assign(barra, { max: c.previsto, value: Math.min(c.feito, c.previsto) });
            barra.setAttribute('aria-label', `${c.nome}: ${c.feito} de ${c.previsto} ${c.unidade}`);
            b.append(barra);
        }
        if (curso) {
            b.append(el('span', curso.progresso >= curso.total ? 'curso concluído'
                : fim ? `no seu ritmo, termina em ${dataCurta(fim)}` : 'sem estudo nas últimas 4 semanas', 'previsao'));
        }
        blocos.push(b);
    }
    document.getElementById('placar').replaceChildren(...blocos);
}

// ---------- Metas do dia selecionado ----------

async function desenharDetalhe() {
    const area = document.getElementById('detalhe');
    const i = estado.dias.findIndex(d => d.data === selecionado);
    const { hoje, folga } = estado.dias[i];

    if (hoje.diaLivre) {
        area.replaceChildren(el('p', `Dia livre: nenhum curso no rodízio de ${DIAS[i % 7].toLowerCase()}.`, 'suave'));
        return;
    }

    const { curso } = hoje;
    const metas = await api('GET', `/api/metas?cursoId=${curso.id}`);
    if (selecionado !== estado.dias[i].data) return; // o usuário já clicou em outro dia

    const unidade = curso.unidade || 'itens';
    const cabecalho = el('div', undefined, 'cabecalho-metas');
    const acoes = el('span', undefined, 'botoes');
    acoes.append(
        botao(folga ? 'Desmarcar folga' : 'Marcar folga', 'secundario pequeno',
            () => acao(() => api(folga ? 'DELETE' : 'PUT', `/api/folgas/${selecionado}`)),
            `${folga ? 'Desmarcar' : 'Marcar'} ${formatarData(selecionado, false)} como folga`),
        botao('Editar curso', 'secundario pequeno', () => editarCurso(curso), `Editar o curso ${curso.nome}`));
    cabecalho.append(el('h2', `Metas de ${curso.nome}`), acoes);

    const cartoes = el('div', undefined, 'cartoes');
    cartoes.append(...metas.map(meta => cartaoDeMeta(meta, curso, unidade)));

    area.replaceChildren(cabecalho);
    const nota = ultimaAnotacao(curso.id, selecionado);
    if (nota) area.append(el('p', `Na sessão de ${formatarData(nota.data, false)}: ${nota.anotacao}`, 'onde-parou'));
    if (metas.length > 1) area.append(linhaDoTempo(metas, curso));
    if (metas.length) {
        area.append(cartoes);
    } else {
        const vazio = el('p', 'Nenhuma meta aberta para este curso. ', 'suave');
        vazio.append(botao('+ Nova meta', 'secundario pequeno', () => novaMeta(curso.id)));
        area.append(vazio);
    }

    // Hoje ou dia passado: quanto foi estudado nesse dia. Dia futuro ainda não tem o que registrar.
    if (selecionado <= estado.hojeIso) area.append(formularioDoDia(estado.dias[i], curso));
}

// "Hoje eu fiz [N] aulas · Anotação [...] · Salvar" de um dia (hoje ou passado). Usado na semana e na tela Hoje.
function formularioDoDia({ data, feito, anotacao }, curso) {
    const unidade = (curso.unidade || 'itens').toLowerCase();
    const linha = el('div', undefined, 'progresso-hoje');
    const quando = data === estado.hojeIso ? 'Hoje eu fiz'
        : `Em ${DIAS[diaDaSemana(data)].toLowerCase()}, ${formatarData(data, false)}, eu fiz`;
    const rotulo = el('label', quando);
    rotulo.className = 'linha';
    const campo = el('input');
    Object.assign(campo, { type: 'number', min: 0, value: feito });
    rotulo.append(campo, el('span', unidade));
    const rotuloNota = el('label', 'Anotação');
    rotuloNota.className = 'linha anotacao';
    const nota = el('input');
    Object.assign(nota, { type: 'text', maxLength: 255, value: anotacao ?? '', placeholder: 'onde parou, o que revisar…' });
    rotuloNota.append(nota);
    const salvar = () => acao(async () => {
        // A API guarda o progresso total do curso e soma a diferença no registro do dia escolhido.
        if (Number(campo.value) !== feito) {
            await api('PUT', `/api/cursos/${curso.id}/progresso`,
                { progresso: curso.progresso + Number(campo.value) - feito, data });
        }
        if (nota.value.trim() !== (anotacao ?? '')) {
            await api('PUT', '/api/anotacoes', { cursoId: curso.id, data, texto: nota.value });
        }
    });
    for (const c of [campo, nota]) c.onkeydown = e => { if (e.key === 'Enter') salvar(); };
    linha.append(rotulo, rotuloNota, botao('Salvar', 'primario', salvar));
    return linha;
}

// A anotação mais recente do curso antes de `dataIso` (o "onde parei" da sessão anterior).
function ultimaAnotacao(cursoId, dataIso) {
    return [...estado.historico, ...estado.dias]
        .filter(d => d.hoje.curso?.id === cursoId && d.anotacao && d.data < dataIso)
        .reduce((ultima, d) => (!ultima || d.data > ultima.data ? d : ultima), null);
}

// As metas abertas do curso numa linha só: até onde você chegou e onde fica cada meta (alvo e prazo).
function linhaDoTempo(metas, curso) {
    const fim = Math.max(curso.progresso, ...metas.map(m => m.valorAlvo));
    const linha = el('div', undefined, 'linha-do-tempo');
    linha.style.setProperty('--cor', corDoCurso(curso.id));
    linha.setAttribute('role', 'img');
    linha.setAttribute('aria-label', `Você está em ${curso.progresso}. Metas: `
        + metas.map(m => `${m.valorAlvo} até ${formatarData(m.dataLimite, false)}`).join(', '));
    const feito = el('div', undefined, 'trilho-feito');
    feito.style.width = `${curso.progresso / fim * 100}%`;
    linha.append(feito, ...metas.map(m => {
        const marco = el('div', undefined, 'marco');
        marco.classList.toggle('alcancado', curso.progresso >= m.valorAlvo);
        marco.style.left = `${m.valorAlvo / fim * 100}%`;
        marco.title = m.descricao || 'Meta sem descrição';
        marco.append(el('strong', String(m.valorAlvo)), el('span', formatarData(m.dataLimite, false)));
        return marco;
    }));
    return linha;
}

// Mapa de estudo: uma coluna por semana (segunda em cima); `dias` precisa começar numa segunda.
// Cada coluna é um botão que abre aquela semana; a semana que está na tela fica contornada.
// Mais quente = mais estudo naquele dia, em relação ao maior dia daquele curso no período.
function desenharMapa(mapa = document.getElementById('mapa'), dias = estado.historico) {
    const maximo = {};
    for (const { hoje, feito } of dias) {
        if (hoje.curso) maximo[hoje.curso.id] = Math.max(maximo[hoje.curso.id] ?? 0, feito);
    }
    const naTela = location.hash.startsWith('#semana') ? new Set(estado.dias.map(d => d.data)) : new Set();
    const semanas = [];
    for (let i = 0; i < dias.length; i += 7) semanas.push(dias.slice(i, i + 7));
    mapa.replaceChildren(...semanas.map(semana => {
        const coluna = el('button', undefined, 'semana-mapa');
        coluna.type = 'button';
        const feitos = semana.filter(d => d.situacao === 'feito').length;
        const perdidos = semana.filter(d => d.situacao === 'perdido').length;
        coluna.setAttribute('aria-label', `Semana de ${formatarData(semana[0].data, false)}: `
            + `${feitos} ${feitos === 1 ? 'dia' : 'dias'} de estudo, ${perdidos} ${perdidos === 1 ? 'perdido' : 'perdidos'}`);
        if (semana.some(d => naTela.has(d.data))) coluna.setAttribute('aria-current', 'true');
        coluna.onclick = () => abrirSemanaDe(semana[0].data);
        coluna.append(...semana.map(d => celulaDoMapa(d, maximo)));
        return coluna;
    }));
}

function celulaDoMapa({ data, hoje, feito, situacao }, maximo) {
    const celula = el('span', undefined, 'celula');
    const curso = hoje.curso;
    if (!curso) {
        celula.classList.add('livre');
        celula.title = `${formatarData(data, false)}: livre`;
        return celula;
    }
    celula.dataset.nivel = nivelDoDia(feito, maximo[curso.id]);
    if (situacao) celula.classList.add(situacao);
    const unidade = (curso.unidade || 'itens').toLowerCase();
    celula.title = `${formatarData(data, false)}: ` + (feito ? `${feito} ${unidade} de ${curso.nome}`
        : situacao === 'folga' ? `folga (${curso.nome})` : situacao === 'perdido' ? `perdido (${curso.nome})` : curso.nome);
    return celula;
}

// Abre na aba Semana a semana que começa na segunda `segundaIso`.
function abrirSemanaDe(segundaIso) {
    const atual = inicioDaSemana(new Date());
    const [a, m, d] = segundaIso.split('-').map(Number);
    const semanas = Math.round((new Date(a, m - 1, d) - atual) / (7 * 24 * 60 * 60 * 1000)); // round: horário de verão
    visao = 'semana';
    localStorage.setItem('visao', 'semana');
    if (location.hash !== '#semana') location.hash = '#semana';
    irParaSemana(semanas);
}

function cartaoDeMeta(meta, curso, unidade) {
    const cartao = el('article', undefined, 'cartao');
    cartao.style.setProperty('--cor', corDoCurso(curso.id));
    const dias = diasAte(meta.dataLimite, estado.hojeIso);
    const pct = percentualMeta(curso.progresso, meta.valorAlvo);
    const titulo = meta.descricao || 'Meta sem descrição';

    const topo = el('div', undefined, 'linha-topo');
    const direita = el('span');
    direita.append(el('span', textoPrazo(dias), dias < 0 ? 'vencida' : 'suave'),
        botao('Editar', 'secundario pequeno', () => editarMeta(meta), `Editar a meta ${titulo}`));
    topo.append(el('span', titulo, 'titulo'), direita);

    const barra = el('progress');
    Object.assign(barra, { max: 100, value: pct });
    barra.setAttribute('aria-label', `${titulo}: ${pct}%`);

    const base = el('div', undefined, 'linha-base');
    const concluir = () => acao(() => api('PUT', `/api/metas/${meta.id}/concluir`));
    if (curso.progresso >= meta.valorAlvo) {
        // Alvo atingido: oferece concluir e já abrir o cadastro da próxima meta deste curso.
        const botoes = el('span', undefined, 'botoes');
        botoes.append(
            botao('Concluir e criar a próxima', 'primario pequeno', async () => {
                if (await concluir()) novaMeta(curso.id);
            }, `Concluir a meta ${titulo} e criar a próxima`),
            botao('Concluir', 'secundario pequeno', concluir, `Concluir a meta ${titulo}`));
        base.append(el('span', `Meta alcançada: ${curso.progresso} de ${meta.valorAlvo} ${unidade}`, 'alcancada'), botoes);
    } else {
        base.append(el('span', `${curso.progresso} de ${meta.valorAlvo} ${unidade}, até ${formatarData(meta.dataLimite, false)}`),
            botao('✓ Concluir', 'primario pequeno', concluir, `Concluir a meta ${titulo}`));
    }

    cartao.append(topo, barra, base);
    if (curso.progresso < meta.valorAlvo) {
        const chega = previsaoDoCurso(curso.id, meta.valorAlvo - curso.progresso);
        cartao.append(el('p', chega
            ? `No seu ritmo, chega lá em ${dataCurta(chega)}${chega > meta.dataLimite ? ', depois do prazo' : ''}.`
            : 'Sem estudo nas últimas 4 semanas para prever quando chega.', chega && chega > meta.dataLimite ? 'previsao vencida' : 'previsao'));
    }
    return cartao;
}

// ---------- Janela de cadastro: etapas e edição ----------

// Assistente: etapa aberta, até onde já foi liberado e o curso escolhido na etapa 1.
let assistente = { etapa: 1, liberada: 1, cursoId: null };
let editando = null; // null (assistente), 'curso' ou 'meta' (edição direta pelo ✎, sem etapas)

const TEXTOS = {
    'form-curso': { novo: 'Novo curso', editar: 'Editar curso', salvar: 'Salvar e continuar' },
    'form-meta': { novo: 'Nova meta', editar: 'Editar meta', salvar: 'Adicionar meta' },
};

// Liga ou desliga o modo de edição de um formulário (id guardado em dataset.id).
function modoEdicao(form, id) {
    const t = TEXTOS[form.id];
    const comId = id != null;
    if (!comId) form.reset();
    form.dataset.id = comId ? id : '';
    form.classList.toggle('editando', comId);
    form.querySelector('h3').textContent = comId ? t.editar : t.novo;
    form.querySelector('[data-papel=salvar]').textContent = comId ? 'Salvar alterações' : t.salvar;
    form.querySelector('[data-papel=excluir]').hidden = !comId;
    form.querySelector('[data-papel=cancelar]').hidden = !comId;
}

function opcoesDeCursos(select) {
    const escolhido = select.value;
    select.replaceChildren(...estado.cursos.map(c => {
        const opcao = el('option', c.nome);
        opcao.value = c.id;
        return opcao;
    }));
    if (escolhido) select.value = escolhido;
}

// Uma caixa de marcar por dia: marcada se o dia é deste curso; se for de outro, mostra de quem é.
function desenharDiasDoCurso(container, cursoId) {
    container.style.setProperty('--cor', corDoCurso(cursoId));
    container.replaceChildren(...DIAS.map((nome, i) => {
        const dia = i + 1;
        const dono = estado.rodizio[dia];
        const caixa = el('input');
        Object.assign(caixa, { type: 'checkbox', checked: dono === cursoId });
        caixa.dataset.dia = dia;
        caixa.onchange = async () => {
            await acao(() => caixa.checked
                ? api('PUT', `/api/rodizio/${dia}`, { cursoId })
                : api('DELETE', `/api/rodizio/${dia}`));
            container.querySelector(`[data-dia="${dia}"]`)?.focus(); // a lista foi redesenhada
        };
        const rotulo = el('label');
        rotulo.append(caixa, el('span', nome));
        if (dono != null && dono !== cursoId) rotulo.append(el('span', `(hoje: ${cursoPorId(dono)?.nome ?? '?'})`, 'dono'));
        return rotulo;
    }));
}

// Redesenha a janela inteira a partir de `estado`, `assistente` e `editando`.
function desenharJanela() {
    document.getElementById('lista-cursos').replaceChildren(...estado.cursos.map(c => {
        const item = el('li');
        item.style.setProperty('--cor', corDoCurso(c.id));
        item.append(el('span', undefined, 'ponto'),
            el('span', c.ativo ? c.nome : `${c.nome} (inativo)`, 'nome'),
            el('span', `${c.progresso}/${c.total} ${c.unidade || ''}`, 'suave'),
            botao('Editar', 'secundario pequeno', () => editarCurso(c), `Editar o curso ${c.nome}`));
        return item;
    }));
    opcoesDeCursos(document.getElementById('usar-existente'));
    opcoesDeCursos(formMeta.cursoId);

    // Se o curso escolhido foi excluído, o assistente volta para a etapa 1.
    if (assistente.cursoId != null && !cursoPorId(assistente.cursoId)) assistente = { etapa: 1, liberada: 1, cursoId: null };

    const etapa = editando === 'curso' ? 1 : editando === 'meta' ? 3 : assistente.etapa;
    document.getElementById('titulo-cadastro').textContent = editando ? 'Editar' : 'Cadastrar';
    document.getElementById('etapas').hidden = !!editando;
    document.querySelectorAll('#etapas [data-ir]').forEach(b => {
        const n = Number(b.dataset.ir);
        b.disabled = n > assistente.liberada;
        b.classList.toggle('feita', n < assistente.liberada);
        if (n === etapa) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    document.querySelectorAll('#cadastro [data-etapa]').forEach(s => { s.hidden = Number(s.dataset.etapa) !== etapa; });

    document.getElementById('bloco-lista').hidden = !!editando;
    document.getElementById('bloco-existente').hidden = !!editando || estado.cursos.length === 0;
    document.getElementById('fim-assistente').hidden = !!editando;
    if (editando) document.getElementById('meta-criada').hidden = true;

    const diasEdicao = document.getElementById('dias-edicao');
    diasEdicao.hidden = editando !== 'curso';
    if (editando === 'curso') desenharDiasDoCurso(document.getElementById('dias-do-curso-edicao'), Number(formCurso.dataset.id));

    if (!editando && etapa === 2) {
        document.getElementById('titulo-etapa-2').textContent = `Em quais dias você estuda ${cursoPorId(assistente.cursoId).nome}?`;
        desenharDiasDoCurso(document.getElementById('dias-do-curso'), assistente.cursoId);
    }
}

function irParaEtapa(n) {
    if (n > assistente.liberada) return;
    assistente.etapa = n;
    if (n === 3) {
        formMeta.cursoId.value = assistente.cursoId;
        document.getElementById('meta-criada').hidden = true;
    }
    desenharJanela();
    focoDaEtapa(n).focus();
}

// Onde o teclado começa em cada etapa (e não no primeiro ✎ da lista de cursos).
function focoDaEtapa(n) {
    if (n === 1) return estado.cursos.length ? document.getElementById('usar-existente') : formCurso.nome;
    if (n === 2) return document.querySelector('#dias-do-curso input');
    return formMeta.descricao;
}

// Conclui a etapa 1 com um curso (novo ou existente) e vai para o rodízio.
function escolherCurso(id) {
    assistente.cursoId = id;
    assistente.liberada = Math.max(assistente.liberada, 2);
    irParaEtapa(2);
}

function abrirJanela() {
    if (!cadastro.open) {
        mostrarErro(null);
        cadastro.showModal();
    }
}

function abrirAssistente() {
    editando = null;
    modoEdicao(formCurso, null);
    modoEdicao(formMeta, null);
    assistente = { etapa: 1, liberada: 1, cursoId: null };
    abrirJanela();
    irParaEtapa(1);
}

function editarCurso(c) {
    editando = 'curso';
    modoEdicao(formCurso, c.id);
    formCurso.nome.value = c.nome;
    formCurso.plataforma.value = c.plataforma || '';
    formCurso.unidade.value = c.unidade || '';
    formCurso.total.value = c.total;
    formCurso.progresso.value = c.progresso;
    formCurso.ativo.checked = c.ativo;
    abrirJanela();
    desenharJanela();
    formCurso.nome.focus();
}

function editarMeta(m) {
    editando = 'meta';
    modoEdicao(formMeta, m.id);
    formMeta.cursoId.value = m.cursoId;
    formMeta.descricao.value = m.descricao || '';
    formMeta.valorAlvo.value = m.valorAlvo;
    formMeta.dataLimite.value = m.dataLimite;
    abrirJanela();
    desenharJanela();
    formMeta.cursoId.focus();
}

// "+ Nova meta" na tela principal: assistente já na etapa 3, com o curso do dia.
function novaMeta(cursoId) {
    abrirAssistente();
    assistente = { etapa: 3, liberada: 3, cursoId };
    irParaEtapa(3);
}

// ---------- Fluxo ----------

let leitura = 0; // conta as leituras: uma resposta atrasada de uma leitura antiga é descartada

// Os dias de uma resposta do /api/calendario, cada um com a situação: feito, folga, perdido ou null.
function comSituacao({ dias, inicio }, hojeIso) {
    return dias.map(({ data, hoje, feito, folga, anotacao, minutos }) => {
        const cursoId = hoje.curso?.id ?? null;
        const situacao = situacaoDoDia(data, hojeIso, cursoId, feito, inicio[cursoId], folga);
        // Curso sem meta aberta (terminado): não há o que perder.
        return { data, hoje, feito, folga, anotacao, minutos, situacao: situacao === 'perdido' && !hoje.meta ? null : situacao };
    });
}

async function recarregar() {
    const minha = ++leitura;
    const agora = new Date();
    const hojeIso = paraIso(agora);
    const atual = inicioDaSemana(agora);
    const datas = visao === 'mes'
        ? diasDoMes(agora)
        : diasDaSemana(new Date(atual.getFullYear(), atual.getMonth(), atual.getDate() + 7 * deslocamento));
    if (!datas.includes(selecionado)) selecionado = datas.includes(hojeIso) ? hojeIso : datas[0];

    // Histórico: 13 semanas inteiras até hoje (o mapa, a sequência e o ritmo da previsão saem dele).
    // shortcut: a sequência não passa de 13 semanas; se precisar, buscar um período maior.
    const antes = paraIso(new Date(atual.getFullYear(), atual.getMonth(), atual.getDate() - 7 * 12));
    const [cursos, rodizio, avisos, calendario, historico] = await Promise.all([
        api('GET', '/api/cursos'), api('GET', '/api/rodizio'), api('GET', `/api/avisos?data=${hojeIso}`),
        api('GET', `/api/calendario?de=${datas[0]}&ate=${datas.at(-1)}`),
        api('GET', `/api/calendario?de=${antes}&ate=${hojeIso}`),
    ]);
    if (minha !== leitura) return; // trocaram de semana ou de visão enquanto esta leitura chegava

    const passado = comSituacao(historico, hojeIso);
    estado = {
        cursos, rodizio, hojeIso, dias: comSituacao(calendario, hojeIso), historico: passado, inicio: historico.inicio,
        sequencia: sequencia(passado.map(d => d.situacao)),
    };
    document.getElementById('semana-atual').disabled = deslocamento === 0;
    document.querySelector('.navegacao').hidden = visao === 'mes';
    document.getElementById('dias-semana').hidden = visao !== 'mes';
    document.getElementById('titulo-calendario').textContent = visao === 'mes' ? 'Meu mês' : 'Minha semana';
    document.getElementById('ver-semana').setAttribute('aria-pressed', visao === 'semana');
    document.getElementById('ver-mes').setAttribute('aria-pressed', visao === 'mes');

    desenharAvisos(avisos);
    desenharMapa();
    desenharSemana();
    desenharJanela();
    await desenharDetalhe();
    await mostrarTela(); // as outras abas também usam `estado` (a da semana já foi desenhada acima)
}

// Roda uma alteração, mostra o erro se houver e recarrega a tela. Devolve true se deu certo.
async function acao(fn) {
    let ok = true;
    try {
        await fn();
        mostrarErro(null);
    } catch (e) {
        ok = false;
        mostrarErro(e);
    }
    await recarregar().catch(mostrarErro);
    return ok;
}

function irParaSemana(n) {
    deslocamento = n;
    recarregar().catch(mostrarErro);
}
document.getElementById('semana-anterior').onclick = () => irParaSemana(deslocamento - 1);
document.getElementById('semana-seguinte').onclick = () => irParaSemana(deslocamento + 1);
document.getElementById('semana-atual').onclick = () => irParaSemana(0);

function mudarVisao(v) {
    visao = v;
    localStorage.setItem('visao', v); // lembra a visão escolhida ao reabrir a página
    irParaSemana(0);
}
document.getElementById('ver-semana').onclick = () => mudarVisao('semana');
document.getElementById('ver-mes').onclick = () => mudarVisao('mes');

// ---------- Lembrete diário ----------
// Com esta página aberta, avisa no horário escolhido se o curso de hoje ainda não teve registro.
// O horário fica no navegador (localStorage); vazio desliga.
const campoLembrete = document.getElementById('hora-lembrete');
campoLembrete.value = localStorage.getItem('lembrete') || '';

function mostrarEstadoLembrete() {
    const texto = document.getElementById('estado-lembrete');
    if (!('Notification' in window)) texto.textContent = 'Este navegador não mostra notificações.';
    else if (campoLembrete.value && Notification.permission === 'denied') texto.textContent = 'O navegador bloqueou as notificações deste site; libere nas configurações dele.';
    else texto.textContent = campoLembrete.value ? 'Funciona com esta página aberta (pode ficar numa aba em segundo plano).' : '';
}

campoLembrete.onchange = async () => {
    if (campoLembrete.value && 'Notification' in window && Notification.permission === 'default') {
        await Notification.requestPermission();
    }
    localStorage.setItem('lembrete', campoLembrete.value);
    mostrarEstadoLembrete();
};

async function verificarLembrete() {
    const hora = localStorage.getItem('lembrete');
    if (!hora || !('Notification' in window) || Notification.permission !== 'granted') return;
    const agora = new Date();
    const hojeIso = paraIso(agora);
    if (agora.toTimeString().slice(0, 5) < hora || localStorage.getItem('lembrete-avisado') === hojeIso) return;
    if (estado.hojeIso !== hojeIso) await recarregar(); // a página ficou aberta de um dia para o outro
    const dia = estado.historico.find(d => d.data === hojeIso);
    if (!dia?.hoje.curso || !dia.hoje.meta || dia.feito > 0 || dia.folga) return;
    localStorage.setItem('lembrete-avisado', hojeIso);
    const { curso, ritmoPorSessao, meta } = dia.hoje;
    new Notification(`Hoje é dia de ${curso.nome}`, {
        body: ritmoPorSessao > 0
            ? `${ritmoPorSessao} ${(curso.unidade || 'itens').toLowerCase()} para a meta de ${formatarData(meta.dataLimite, false)}.`
            : 'Registre o que você estudou hoje.',
    });
}
mostrarEstadoLembrete();
setInterval(() => verificarLembrete().catch(mostrarErro), 60_000);

document.getElementById('abrir-cadastro').onclick = abrirAssistente;
document.getElementById('fechar-cadastro').onclick = () => cadastro.close();
document.getElementById('concluir-cadastro').onclick = () => cadastro.close();
cadastro.addEventListener('close', () => {
    // O ✎ que abriu a janela pode ter sido redesenhado (e sumido); aí o foco ficaria preso na janela
    // fechada ou cairia no <body>. Nesses casos, volta para o "+ Cadastrar".
    const foco = document.activeElement;
    if (!foco || foco === document.body || cadastro.contains(foco)) {
        document.getElementById('abrir-cadastro').focus();
    }
    mostrarErro(null);
    editando = null;
    modoEdicao(formCurso, null);
    modoEdicao(formMeta, null);
});

document.querySelectorAll('#etapas [data-ir]').forEach(b => { b.onclick = () => irParaEtapa(Number(b.dataset.ir)); });
document.getElementById('usar-curso').onclick = () => escolherCurso(Number(document.getElementById('usar-existente').value));
document.getElementById('ir-meta').onclick = () => {
    assistente.liberada = 3;
    irParaEtapa(3);
};

// Na edição direta, "Cancelar edição" só fecha a janela (o foco volta para o ✎ que a abriu).
for (const form of [formCurso, formMeta]) {
    form.querySelector('[data-papel=cancelar]').onclick = () => cadastro.close();
}

formCurso.onsubmit = async evento => {
    evento.preventDefault();
    const f = formCurso;
    const id = f.dataset.id;
    const corpo = {
        nome: f.nome.value,
        plataforma: f.plataforma.value,
        unidade: f.unidade.value,
        total: Number(f.total.value),
        progresso: Number(f.progresso.value),
        ativo: f.ativo.checked,
    };
    if (id) {
        if (await acao(() => api('PUT', `/api/cursos/${id}`, corpo))) cadastro.close();
        return;
    }
    let novo;
    if (await acao(async () => { novo = await api('POST', '/api/cursos', corpo); })) {
        modoEdicao(f, null);
        escolherCurso(novo.id);
    }
};

formMeta.onsubmit = async evento => {
    evento.preventDefault();
    const f = formMeta;
    const id = f.dataset.id;
    const corpo = {
        cursoId: Number(f.cursoId.value),
        descricao: f.descricao.value,
        valorAlvo: Number(f.valorAlvo.value),
        dataLimite: f.dataLimite.value,
        concluido: false,
    };
    if (id) {
        if (await acao(() => api('PUT', `/api/metas/${id}`, corpo))) cadastro.close();
        return;
    }
    if (await acao(() => api('POST', '/api/metas', corpo))) {
        modoEdicao(f, null);
        f.cursoId.value = corpo.cursoId; // pronto para outra meta do mesmo curso
        document.getElementById('meta-criada').hidden = false;
        f.descricao.focus();
    }
};

// Excluir curso: avisa quantas metas abertas somem junto e de quais dias do rodízio ele sai.
formCurso.querySelector('[data-papel=excluir]').onclick = async () => {
    const id = Number(formCurso.dataset.id);
    const curso = cursoPorId(id);
    try {
        const metas = await api('GET', `/api/metas?cursoId=${id}`);
        const diasNoRodizio = Object.entries(estado.rodizio)
            .filter(([, cursoId]) => cursoId === id)
            .map(([dia]) => DIAS[dia - 1].toLowerCase());
        const partes = [`todas as metas dele (${metas.length} aberta(s))`];
        if (diasNoRodizio.length) partes.push(`o tira do rodízio (${diasNoRodizio.join(', ')})`);
        if (!await confirmar(`Excluir "${curso.nome}" também apaga ${partes.join(' e ')}.`)) return;
    } catch (e) {
        mostrarErro(e);
        return;
    }
    if (await acao(() => api('DELETE', `/api/cursos/${id}`))) cadastro.close();
};

formMeta.querySelector('[data-papel=excluir]').onclick = async () => {
    const id = formMeta.dataset.id;
    if (!await confirmar(`Excluir a meta "${formMeta.descricao.value || 'sem descrição'}"?`)) return;
    if (await acao(() => api('DELETE', `/api/metas/${id}`))) cadastro.close();
};

// O primeiro recarregar() fica no fim do telas.js: ele chama mostrarTela(), que só existe depois que o telas.js carrega.
