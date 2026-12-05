// Tela do planner: só fetch e DOM, sem framework.
// Texto vindo do banco entra sempre por textContent (nunca innerHTML) para não virar HTML.

const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']; // índice + 1 = número da API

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

function mostrarErro(erro) {
    const caixa = document.getElementById('mensagem');
    caixa.textContent = erro ? erro.message : '';
    caixa.hidden = !erro;
}

// Cria um elemento com texto e classe, para montar a tela sem innerHTML.
function el(tag, texto, classe) {
    const e = document.createElement(tag);
    if (texto !== undefined) e.textContent = texto;
    if (classe) e.className = classe;
    return e;
}

// Dias entre hoje e uma data "AAAA-MM-DD". Usa UTC dos dois lados para o fuso não atrapalhar.
function diasAte(dataIso) {
    const [a, m, d] = dataIso.split('-').map(Number);
    const agora = new Date();
    const hoje = Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate());
    return Math.round((Date.UTC(a, m - 1, d) - hoje) / 86_400_000);
}

function textoPrazo(dias) {
    if (dias < 0) return `venceu há ${-dias} dia(s)`;
    if (dias === 0) return 'vence hoje';
    return `faltam ${dias} dia(s)`;
}

function formatarData(dataIso) {
    const [a, m, d] = dataIso.split('-');
    return `${d}/${m}/${a}`;
}

// ---------- Hoje ----------

function desenharHoje(hoje) {
    const area = document.getElementById('conteudo-hoje');
    area.replaceChildren();

    if (hoje.diaLivre) {
        area.append(el('p', 'Dia livre: nenhum curso no rodízio hoje.', 'curso'));
        return;
    }

    const { curso, meta } = hoje;
    const unidade = curso.unidade || 'itens';
    area.append(
        el('p', curso.nome, 'curso'),
        el('p', `${curso.progresso} de ${curso.total} ${unidade}`, 'suave'),
    );

    if (meta) {
        const dias = diasAte(meta.dataLimite);
        area.append(
            el('p', `Meta: ${meta.descricao || 'sem descrição'}. Chegar a ${meta.valorAlvo} ${unidade} até ${formatarData(meta.dataLimite)}.`),
            el('p', textoPrazo(dias), dias < 0 ? 'vencida' : 'suave'),
            el('p', hoje.ritmoPorSessao > 0 ? `Hoje: ~${hoje.ritmoPorSessao} ${unidade}` : 'Meta já alcançada!', 'ritmo'),
        );
    } else {
        area.append(el('p', 'Nenhuma meta aberta para este curso.', 'suave'));
    }

    // Atualizar progresso
    const acoes = el('div', undefined, 'acoes');
    const rotulo = el('label', 'Progresso');
    const campo = el('input');
    Object.assign(campo, { type: 'number', min: 0, max: curso.total, value: curso.progresso });
    rotulo.append(campo);
    const salvar = el('button', 'Salvar progresso');
    salvar.onclick = () => acao(() => api('PUT', `/api/cursos/${curso.id}/progresso`, { progresso: Number(campo.value) }));
    acoes.append(rotulo, salvar);

    if (meta) {
        const concluir = el('button', 'Concluir meta');
        concluir.onclick = () => acao(() => api('PUT', `/api/metas/${meta.id}/concluir`));
        acoes.append(concluir);
    }
    area.append(acoes);
}

// ---------- Planejar ----------

function desenharCursos(cursos) {
    const corpo = document.getElementById('lista-cursos');
    corpo.replaceChildren(...cursos.map(c => {
        const linha = el('tr');
        linha.append(
            el('td', c.ativo ? c.nome : `${c.nome} (inativo)`),
            el('td', c.plataforma || ''),
            el('td', `${c.progresso}/${c.total} ${c.unidade || ''}`),
        );
        return linha;
    }));

    // Opções de curso usadas no formulário de meta.
    const select = document.querySelector('#form-meta select[name=cursoId]');
    select.replaceChildren(...cursos.map(c => {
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
        select.append(el('option', '— nenhum —'));
        select.firstChild.value = '';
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
    const [hoje, cursos, rodizio] = await Promise.all([
        api('GET', '/api/hoje'), api('GET', '/api/cursos'), api('GET', '/api/rodizio'),
    ]);
    desenharHoje(hoje);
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
