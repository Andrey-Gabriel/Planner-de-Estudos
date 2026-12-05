// Tela do planner: semana, detalhe do dia e janela de cadastro. Só fetch e DOM, sem framework.
// Texto vindo do banco entra sempre por textContent (nunca innerHTML) para não virar HTML.
// As contas de data e porcentagem estão em semana.js.

const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']; // índice + 1 = número da API

const cadastro = document.getElementById('cadastro');
let selecionado = null; // data "AAAA-MM-DD" do dia aberto no detalhe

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

function formatarData(iso, comAno = true) {
    const [a, m, d] = iso.split('-');
    return comAno ? `${d}/${m}/${a}` : `${d}/${m}`;
}

function textoPrazo(dias) {
    if (dias < 0) return `venceu há ${-dias} dia(s)`;
    if (dias === 0) return 'vence hoje';
    return `faltam ${dias} dia(s)`;
}

// ---------- Semana ----------

function desenharSemana(dias, hojeIso) {
    document.getElementById('titulo-semana').textContent =
        `Semana de ${formatarData(dias[0].data, false)} a ${formatarData(dias[6].data, false)}`;

    document.getElementById('semana').replaceChildren(...dias.map(({ data, hoje }, i) => {
        const passado = data < hojeIso; // "AAAA-MM-DD" compara certo como texto
        const botao = el('button', undefined, 'dia');
        botao.classList.toggle('hoje', data === hojeIso);
        botao.classList.toggle('passado', passado);
        botao.classList.toggle('selecionado', data === selecionado);
        botao.setAttribute('aria-pressed', data === selecionado);
        botao.append(el('span', `${DIAS[i]}${data === hojeIso ? ' · hoje' : ''}`, 'nome-dia'),
            el('span', formatarData(data, false), 'data-dia'));

        if (hoje.diaLivre) {
            botao.append(el('span', 'livre', 'livre'));
        } else {
            botao.append(el('span', hoje.curso.nome, 'curso-dia'));
            if (!passado && hoje.meta) {
                botao.append(el('span', hoje.ritmoPorSessao > 0
                    ? `~${hoje.ritmoPorSessao} ${hoje.curso.unidade || ''}` : 'meta ok', 'ritmo-dia'));
            }
        }
        botao.onclick = () => {
            selecionado = data;
            desenharSemana(dias, hojeIso);
            desenharDetalhe(dias[i], i, hojeIso);
            // redesenhar troca os botões; devolve o foco ao dia clicado para quem usa teclado
            document.querySelector('.dia.selecionado').focus();
        };
        const item = el('li');
        item.append(botao);
        return item;
    }));
}

// ---------- Detalhe do dia ----------

function desenharDetalhe({ data, hoje }, i, hojeIso) {
    const area = document.getElementById('detalhe');
    const ehHoje = data === hojeIso;
    area.replaceChildren(el('h2', `${DIAS[i]}, ${formatarData(data)}${ehHoje ? ' (hoje)' : ''}`));

    if (hoje.diaLivre) {
        area.append(el('p', 'Dia livre: nenhum curso no rodízio.', 'suave'));
        return;
    }

    const { curso, meta } = hoje;
    const unidade = curso.unidade || 'itens';
    area.append(el('p', curso.nome, 'curso'),
        el('p', `${curso.progresso} de ${curso.total} ${unidade} no curso`, 'suave'));

    if (meta) {
        const dias = diasAte(meta.dataLimite, hojeIso);
        const pct = percentualMeta(curso.progresso, meta.valorAlvo);
        const barra = el('progress');
        Object.assign(barra, { max: 100, value: pct, id: 'barra-meta' });
        const rotulo = el('label', `${Math.min(curso.progresso, meta.valorAlvo)} de ${meta.valorAlvo} ${unidade} (${pct}%)`);
        rotulo.htmlFor = 'barra-meta';

        area.append(
            el('p', `Meta: ${meta.descricao || 'sem descrição'}. Chegar a ${meta.valorAlvo} ${unidade} até ${formatarData(meta.dataLimite)}.`),
            el('p', textoPrazo(dias), dias < 0 ? 'vencida' : 'suave'),
            barra, rotulo,
        );
        if (data >= hojeIso) {
            area.append(el('p', hoje.ritmoPorSessao > 0
                ? `${ehHoje ? 'Hoje' : 'Neste dia'}: ~${hoje.ritmoPorSessao} ${unidade}`
                : 'Meta já alcançada!', 'ritmo'));
        }
    } else {
        area.append(el('p', 'Nenhuma meta aberta para este curso.', 'suave'));
    }

    if (!ehHoje) return;

    // Só hoje dá para registrar progresso e concluir a meta.
    const acoes = el('div', undefined, 'acoes');
    const rotuloCampo = el('label', 'Progresso');
    const campo = el('input');
    Object.assign(campo, { type: 'number', min: 0, max: curso.total, value: curso.progresso });
    rotuloCampo.append(campo);
    const salvar = el('button', 'Salvar progresso');
    salvar.onclick = () => acao(() => api('PUT', `/api/cursos/${curso.id}/progresso`, { progresso: Number(campo.value) }));
    acoes.append(rotuloCampo, salvar);
    if (meta) {
        const concluir = el('button', 'Concluir meta', 'secundario');
        concluir.onclick = () => acao(() => api('PUT', `/api/metas/${meta.id}/concluir`));
        acoes.append(concluir);
    }
    area.append(acoes);
}

// ---------- Avisos de prazo ----------

// Faixa com as metas que vencem nos próximos dias; as vencidas em vermelho. Some se não houver nenhuma.
function desenharAvisos(avisos, cursos, hojeIso) {
    const area = document.getElementById('avisos');
    area.hidden = avisos.length === 0;
    const nomeCurso = id => cursos.find(c => c.id === id)?.nome ?? '';
    const lista = el('ul');
    lista.append(...avisos.map(m => {
        const dias = diasAte(m.dataLimite, hojeIso);
        return el('li', `${m.descricao || 'Meta sem descrição'} (${nomeCurso(m.cursoId)}): ${textoPrazo(dias)}`,
            dias < 0 ? 'vencida' : undefined);
    }));
    area.replaceChildren(el('strong', 'Prazos próximos'), lista);
}

// ---------- Janela de cadastro ----------

function desenharCursos(cursos) {
    document.getElementById('lista-cursos').replaceChildren(...cursos.map(c => {
        const linha = el('tr');
        linha.append(
            el('td', c.ativo ? c.nome : `${c.nome} (inativo)`),
            el('td', c.plataforma || ''),
            el('td', `${c.progresso}/${c.total} ${c.unidade || ''}`),
        );
        return linha;
    }));

    document.querySelector('#form-meta select[name=cursoId]').replaceChildren(...cursos.map(c => {
        const opcao = el('option', c.nome);
        opcao.value = c.id;
        return opcao;
    }));
}

function desenharRodizio(rodizio, cursos) {
    const area = document.getElementById('rodizio');
    area.replaceChildren();
    DIAS.forEach((nome, i) => {
        const dia = i + 1;
        const select = el('select');
        select.id = `dia-${dia}`;
        const nenhum = el('option', '— nenhum —');
        nenhum.value = '';
        select.append(nenhum);
        cursos.forEach(c => {
            const opcao = el('option', c.nome);
            opcao.value = c.id;
            select.append(opcao);
        });
        select.value = rodizio[dia] ?? '';
        select.onchange = () => acao(() => select.value
            ? api('PUT', `/api/rodizio/${dia}`, { cursoId: Number(select.value) })
            : api('DELETE', `/api/rodizio/${dia}`));

        const rotulo = el('label', nome);
        rotulo.htmlFor = select.id;
        area.append(rotulo, select);
    });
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
    const dias = datas.map((data, i) => ({ data, hoje: respostas[i] }));

    desenharAvisos(avisos, cursos, hojeIso);
    desenharSemana(dias, hojeIso);
    const i = datas.indexOf(selecionado);
    desenharDetalhe(dias[i], i, hojeIso);
    desenharCursos(cursos);
    desenharRodizio(rodizio, cursos);
}

// Roda uma alteração, mostra o erro se houver e recarrega a tela.
async function acao(fn) {
    try {
        await fn();
        mostrarErro(null);
    } catch (e) {
        mostrarErro(e);
    }
    await recarregar().catch(mostrarErro);
}

document.getElementById('abrir-cadastro').onclick = () => {
    mostrarErro(null);
    cadastro.showModal();
};
document.getElementById('fechar-cadastro').onclick = () => cadastro.close();
cadastro.addEventListener('close', () => mostrarErro(null));

document.getElementById('form-curso').onsubmit = evento => {
    evento.preventDefault();
    const f = evento.target;
    acao(async () => {
        await api('POST', '/api/cursos', {
            nome: f.nome.value,
            plataforma: f.plataforma.value,
            unidade: f.unidade.value,
            total: Number(f.total.value),
            progresso: Number(f.progresso.value),
            ativo: f.ativo.checked,
        });
        f.reset();
    });
};

document.getElementById('form-meta').onsubmit = evento => {
    evento.preventDefault();
    const f = evento.target;
    acao(async () => {
        await api('POST', '/api/metas', {
            cursoId: Number(f.cursoId.value),
            descricao: f.descricao.value,
            valorAlvo: Number(f.valorAlvo.value),
            dataLimite: f.dataLimite.value,
            concluido: false,
        });
        f.reset();
    });
};

recarregar().catch(mostrarErro);
