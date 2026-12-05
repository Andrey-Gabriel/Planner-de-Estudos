// Tela do planner: semana em quadro, metas do dia e janela de cadastro/edição. Só fetch e DOM, sem framework.
// Texto vindo do banco entra sempre por textContent (nunca innerHTML) para não virar HTML.
// As contas de data, porcentagem e cor estão em semana.js.

const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']; // índice + 1 = número da API
const CURTOS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

const cadastro = document.getElementById('cadastro');
const formCurso = document.getElementById('form-curso');
const formMeta = document.getElementById('form-meta');

let selecionado = null; // data "AAAA-MM-DD" do dia aberto
let estado = { cursos: [], rodizio: {}, dias: [], hojeIso: '' }; // última leitura da API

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

// ---------- Avisos de prazo ----------

// Faixa com as metas que vencem nos próximos dias; as vencidas em vermelho. Some se não houver nenhuma.
function desenharAvisos(avisos) {
    const area = document.getElementById('avisos');
    area.hidden = avisos.length === 0;
    const lista = el('ul');
    lista.append(...avisos.map(m => {
        const dias = diasAte(m.dataLimite, estado.hojeIso);
        return el('li', `${m.descricao || 'Meta sem descrição'} (${cursoPorId(m.cursoId)?.nome ?? ''}): ${textoPrazo(dias)}`,
            dias < 0 ? 'vencida' : undefined);
    }));
    area.replaceChildren(el('strong', '⚠ Prazos próximos'), lista);
}

// ---------- Semana ----------

function desenharSemana() {
    const { dias, hojeIso } = estado;
    document.getElementById('titulo-semana').textContent =
        `${formatarData(dias[0].data, false)} – ${formatarData(dias[6].data, false)}`;

    const grade = document.getElementById('semana');
    grade.style.gridTemplateColumns = dias.map(d => d.data === selecionado ? '2.3fr' : '1fr').join(' ');

    grade.replaceChildren(...dias.map(({ data, hoje }, i) => {
        const ehHoje = data === hojeIso;
        const passado = data < hojeIso; // "AAAA-MM-DD" compara certo como texto
        const aberto = data === selecionado;

        const b = el('button', undefined, 'dia');
        b.classList.toggle('passado', passado && !aberto);
        b.classList.toggle('selecionado', aberto);
        b.classList.toggle('livre', hoje.diaLivre);
        b.setAttribute('aria-pressed', aberto);
        if (!hoje.diaLivre) b.style.setProperty('--cor', corDoCurso(hoje.curso.id));

        const nome = aberto ? `${DIAS[i]} ${data.slice(8)}` : `${CURTOS[i]} ${data.slice(8)}`;
        b.append(el('span', ehHoje ? `${nome} · hoje` : nome, 'nome-dia'));

        if (hoje.diaLivre) {
            b.append(el('span', 'livre', 'curso-dia'));
        } else {
            const unidade = hoje.curso.unidade || 'itens';
            b.append(el('span', hoje.curso.nome, 'curso-dia'));
            const mostraRitmo = !passado && hoje.meta;
            if (aberto && mostraRitmo) {
                b.append(el('span', hoje.ritmoPorSessao > 0 ? `~${hoje.ritmoPorSessao}` : '✓', 'numero'),
                    el('span', hoje.ritmoPorSessao > 0 ? `${unidade} ${ehHoje ? 'hoje' : 'neste dia'}` : 'meta alcançada'),
                    el('span', `${hoje.curso.progresso} de ${hoje.curso.total} no curso`, 'rodape-dia'));
            } else if (mostraRitmo && hoje.ritmoPorSessao > 0) {
                b.append(el('span', `~${hoje.ritmoPorSessao} ${unidade}`, 'ritmo-dia'));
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

// ---------- Metas do dia selecionado ----------

async function desenharDetalhe() {
    const area = document.getElementById('detalhe');
    const i = estado.dias.findIndex(d => d.data === selecionado);
    const { hoje } = estado.dias[i];
    const ehHoje = selecionado === estado.hojeIso;

    if (hoje.diaLivre) {
        area.replaceChildren(el('p', `Dia livre: nenhum curso no rodízio de ${DIAS[i].toLowerCase()}.`, 'suave'));
        return;
    }

    const { curso } = hoje;
    const metas = await api('GET', `/api/metas?cursoId=${curso.id}`);
    if (selecionado !== estado.dias[i].data) return; // o usuário já clicou em outro dia

    const unidade = curso.unidade || 'itens';
    const cabecalho = el('div', undefined, 'cabecalho-metas');
    cabecalho.append(el('h2', `Metas de ${curso.nome}`),
        botao('✎ editar curso', 'icone', () => editarCurso(curso), `Editar o curso ${curso.nome}`));

    const cartoes = el('div', undefined, 'cartoes');
    cartoes.append(...metas.map(meta => cartaoDeMeta(meta, curso, unidade)));

    area.replaceChildren(cabecalho);
    if (metas.length) {
        area.append(cartoes);
    } else {
        const vazio = el('p', 'Nenhuma meta aberta para este curso. ', 'suave');
        vazio.append(botao('+ Nova meta', 'secundario pequeno', () => novaMeta(curso.id)));
        area.append(vazio);
    }

    // Só hoje dá para registrar o progresso.
    if (ehHoje) {
        const linha = el('div', undefined, 'progresso-hoje');
        const rotulo = el('label', 'Progresso hoje');
        rotulo.className = 'linha';
        const campo = el('input');
        Object.assign(campo, { type: 'number', min: 0, max: curso.total, value: curso.progresso });
        rotulo.append(campo);
        linha.append(rotulo, botao('Salvar', 'primario',
            () => acao(() => api('PUT', `/api/cursos/${curso.id}/progresso`, { progresso: Number(campo.value) }))));
        area.append(linha);
    }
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
        botao('✎', 'icone', () => editarMeta(meta), `Editar a meta ${titulo}`));
    topo.append(el('span', titulo, 'titulo'), direita);

    const barra = el('progress');
    Object.assign(barra, { max: 100, value: pct });
    barra.setAttribute('aria-label', `${titulo}: ${pct}%`);

    const base = el('div', undefined, 'linha-base');
    base.append(el('span', `${curso.progresso} de ${meta.valorAlvo} ${unidade} · até ${formatarData(meta.dataLimite, false)}`),
        botao('✓ Concluir', 'primario pequeno', () => acao(() => api('PUT', `/api/metas/${meta.id}/concluir`)),
            `Concluir a meta ${titulo}`));

    cartao.append(topo, barra, base);
    return cartao;
}

// ---------- Janela de cadastro e edição ----------

function desenharCursos() {
    document.getElementById('lista-cursos').replaceChildren(...estado.cursos.map(c => {
        const item = el('li');
        item.style.setProperty('--cor', corDoCurso(c.id));
        item.append(el('span', undefined, 'ponto'),
            el('span', c.ativo ? c.nome : `${c.nome} (inativo)`, 'nome'),
            el('span', `${c.progresso}/${c.total} ${c.unidade || ''}`, 'suave'),
            botao('✎', 'icone', () => editarCurso(c), `Editar o curso ${c.nome}`));
        return item;
    }));

    const select = formMeta.cursoId;
    const escolhido = select.value;
    select.replaceChildren(...estado.cursos.map(c => {
        const opcao = el('option', c.nome);
        opcao.value = c.id;
        return opcao;
    }));
    if (escolhido) select.value = escolhido;
}

function desenharRodizio() {
    const area = document.getElementById('rodizio');
    area.replaceChildren();
    DIAS.forEach((nome, i) => {
        const dia = i + 1;
        const select = el('select');
        select.id = `dia-${dia}`;
        const nenhum = el('option', '— nenhum —');
        nenhum.value = '';
        select.append(nenhum);
        estado.cursos.forEach(c => {
            const opcao = el('option', c.nome);
            opcao.value = c.id;
            select.append(opcao);
        });
        select.value = estado.rodizio[dia] ?? '';
        select.onchange = () => acao(() => select.value
            ? api('PUT', `/api/rodizio/${dia}`, { cursoId: Number(select.value) })
            : api('DELETE', `/api/rodizio/${dia}`));

        const rotulo = el('label', nome);
        rotulo.htmlFor = select.id;
        area.append(rotulo, select);
    });
}

const TEXTOS = {
    'form-curso': { novo: 'Novo curso', editar: 'Editar curso', salvar: 'Adicionar curso' },
    'form-meta': { novo: 'Nova meta', editar: 'Editar meta', salvar: 'Adicionar meta' },
};

// Liga ou desliga o modo de edição de um formulário (id guardado em dataset.id).
function modoEdicao(form, id) {
    const t = TEXTOS[form.id];
    const editando = id != null;
    if (!editando) form.reset();
    form.dataset.id = editando ? id : '';
    form.classList.toggle('editando', editando);
    form.querySelector('h3').textContent = editando ? t.editar : t.novo;
    form.querySelector('[data-papel=salvar]').textContent = editando ? 'Salvar alterações' : t.salvar;
    form.querySelector('[data-papel=excluir]').hidden = !editando;
    form.querySelector('[data-papel=cancelar]').hidden = !editando;
}

// Sai do modo de edição e devolve o foco ao formulário: o botão clicado (Excluir/Cancelar) acabou de sumir.
function sairDaEdicao(form) {
    modoEdicao(form, null);
    form.querySelector('input, select').focus();
}

function abrirJanela(form) {
    if (!cadastro.open) {
        mostrarErro(null);
        cadastro.showModal();
    }
    if (form) {
        form.scrollIntoView({ block: 'start' });
        form.querySelector('input, select').focus();
    }
}

function editarCurso(c) {
    modoEdicao(formCurso, c.id);
    formCurso.nome.value = c.nome;
    formCurso.plataforma.value = c.plataforma || '';
    formCurso.unidade.value = c.unidade || '';
    formCurso.total.value = c.total;
    formCurso.progresso.value = c.progresso;
    formCurso.ativo.checked = c.ativo;
    abrirJanela(formCurso);
}

function editarMeta(m) {
    modoEdicao(formMeta, m.id);
    formMeta.cursoId.value = m.cursoId;
    formMeta.descricao.value = m.descricao || '';
    formMeta.valorAlvo.value = m.valorAlvo;
    formMeta.dataLimite.value = m.dataLimite;
    abrirJanela(formMeta);
}

function novaMeta(cursoId) {
    modoEdicao(formMeta, null);
    formMeta.cursoId.value = cursoId;
    abrirJanela(formMeta);
}

// ---------- Fluxo ----------

async function recarregar() {
    const hojeIso = paraIso(new Date());
    const datas = diasDaSemana(inicioDaSemana(new Date()));
    if (!datas.includes(selecionado)) selecionado = hojeIso;

    const [cursos, rodizio, avisos, ...respostas] = await Promise.all([
        api('GET', '/api/cursos'), api('GET', '/api/rodizio'), api('GET', `/api/avisos?data=${hojeIso}`),
        ...datas.map(d => api('GET', `/api/hoje?data=${d}`)),
    ]);
    estado = { cursos, rodizio, hojeIso, dias: datas.map((data, i) => ({ data, hoje: respostas[i] })) };

    desenharAvisos(avisos);
    desenharSemana();
    desenharCursos();
    desenharRodizio();
    await desenharDetalhe();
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

document.getElementById('abrir-cadastro').onclick = () => {
    modoEdicao(formCurso, null);
    modoEdicao(formMeta, null);
    abrirJanela(null);
};
document.getElementById('fechar-cadastro').onclick = () => cadastro.close();
cadastro.addEventListener('close', () => {
    mostrarErro(null);
    modoEdicao(formCurso, null);
    modoEdicao(formMeta, null);
});

for (const form of [formCurso, formMeta]) {
    form.querySelector('[data-papel=cancelar]').onclick = () => sairDaEdicao(form);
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
    if (await acao(() => id ? api('PUT', `/api/cursos/${id}`, corpo) : api('POST', '/api/cursos', corpo))) {
        modoEdicao(f, null);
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
    if (await acao(() => id ? api('PUT', `/api/metas/${id}`, corpo) : api('POST', '/api/metas', corpo))) {
        modoEdicao(f, null);
    }
};

// Excluir curso: avisa quantas metas abertas somem junto e de quais dias do rodízio ele sai.
formCurso.querySelector('[data-papel=excluir]').onclick = async () => {
    const id = Number(formCurso.dataset.id);
    const curso = cursoPorId(id);
    // Se uma meta deste curso estiver aberta para edição, ela vai sumir junto com o curso.
    const metaDoCurso = formMeta.dataset.id && Number(formMeta.cursoId.value) === id;
    try {
        const metas = await api('GET', `/api/metas?cursoId=${id}`);
        const diasNoRodizio = Object.entries(estado.rodizio)
            .filter(([, cursoId]) => cursoId === id)
            .map(([dia]) => DIAS[dia - 1].toLowerCase());
        const partes = [`todas as metas dele (${metas.length} aberta(s))`];
        if (diasNoRodizio.length) partes.push(`o tira do rodízio (${diasNoRodizio.join(', ')})`);
        if (!confirm(`Excluir "${curso.nome}" também apaga ${partes.join(' e ')}. Continuar?`)) return;
    } catch (e) {
        mostrarErro(e);
        return;
    }
    if (await acao(() => api('DELETE', `/api/cursos/${id}`))) {
        if (metaDoCurso) modoEdicao(formMeta, null);
        sairDaEdicao(formCurso);
    }
};

formMeta.querySelector('[data-papel=excluir]').onclick = async () => {
    const id = formMeta.dataset.id;
    if (!confirm(`Excluir a meta "${formMeta.descricao.value || 'sem descrição'}"?`)) return;
    if (await acao(() => api('DELETE', `/api/metas/${id}`))) sairDaEdicao(formMeta);
};

recarregar().catch(mostrarErro);
