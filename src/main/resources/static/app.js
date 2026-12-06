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
let estado = { cursos: [], rodizio: {}, dias: [], hojeIso: '', sequencia: 0 }; // última leitura da API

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
function confirmar(texto) {
    const janela = document.getElementById('confirmar');
    document.getElementById('texto-confirmar').textContent = texto;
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
        area.append(el('strong', '✗ Dias perdidos'), lista);
    }

    if (avisos.length) {
        const lista = el('ul');
        lista.append(...avisos.map(m => {
            const dias = diasAte(m.dataLimite, estado.hojeIso);
            return el('li', `${m.descricao || 'Meta sem descrição'} (${cursoPorId(m.cursoId)?.nome ?? ''}): ${textoPrazo(dias)}`,
                dias < 0 ? 'vencida' : undefined);
        }));
        area.append(el('strong', '⚠ Prazos próximos'), lista);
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
            const mostraRitmo = !passado && hoje.meta;
            if (situacao === 'feito') {
                const meta = ehHoje && hoje.ritmoPorSessao > 0 ? ` de ${hoje.ritmoPorSessao}` : '';
                b.append(el('span', ehHoje ? `✓ feito: ${feito}${meta} ${unidade}` : `✓ ${feito} ${unidade}`, 'feito'));
            } else if (situacao === 'perdido') {
                b.append(el('span', '✗ perdido', 'perdido'));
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
    if (situacao === 'perdido') b.append(el('span', '✗ perdido', 'perdido'));
    // Só nesta semana: mais adiante o ritmo é calculado como se nada fosse feito até lá e só cresce.
    const nestaSemana = diasAte(data, paraIso(inicioDaSemana(new Date()))) < 7;
    if (!passado && nestaSemana && !hoje.diaLivre && !hoje.meta) {
        b.append(el('span', 'sem meta', 'sem-meta'));
    } else if (!passado && nestaSemana && situacao !== 'feito' && hoje.meta && hoje.ritmoPorSessao > 0) {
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
    const blocos = [
        bloco(String(seguidos), seguidos === 1 ? 'dia seguido estudando' : 'dias seguidos estudando',
            seguidos ? 'sequencia acesa' : 'sequencia'),
    ];
    if (deslocamento <= 0) { // semana futura ainda não tem dia cumprido
        blocos.push(bloco(String(feitos), `de ${feitos + perdidos} ${feitos + perdidos === 1 ? 'dia cumprido' : 'dias cumpridos'} ${periodo}`, 'cumpridos'));
    }
    for (const c of cursos) {
        const b = bloco(String(c.feito), soFeito ? `${c.unidade} ${periodo}` : `de ${c.previsto} ${c.unidade} ${periodo}`, 'curso-placar');
        b.style.setProperty('--cor', corDoCurso(c.id));
        b.prepend(el('span', c.nome, 'nome-placar'));
        if (!soFeito && c.previsto > 0) {
            const barra = el('progress');
            Object.assign(barra, { max: c.previsto, value: Math.min(c.feito, c.previsto) });
            barra.setAttribute('aria-label', `${c.nome}: ${c.feito} de ${c.previsto} ${c.unidade}`);
            b.append(barra);
        }
        blocos.push(b);
    }
    document.getElementById('placar').replaceChildren(...blocos);
}

// ---------- Metas do dia selecionado ----------

async function desenharDetalhe() {
    const area = document.getElementById('detalhe');
    const i = estado.dias.findIndex(d => d.data === selecionado);
    const { hoje, feito } = estado.dias[i];
    const ehHoje = selecionado === estado.hojeIso;

    if (hoje.diaLivre) {
        area.replaceChildren(el('p', `Dia livre: nenhum curso no rodízio de ${DIAS[i % 7].toLowerCase()}.`, 'suave'));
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

    // Hoje ou dia passado: quanto foi estudado nesse dia. Dia futuro ainda não tem o que registrar.
    if (selecionado <= estado.hojeIso) {
        const linha = el('div', undefined, 'progresso-hoje');
        const quando = ehHoje ? 'Hoje eu fiz' : `Em ${DIAS[i % 7].toLowerCase()}, ${formatarData(selecionado, false)}, eu fiz`;
        const rotulo = el('label', quando);
        rotulo.className = 'linha';
        const campo = el('input');
        Object.assign(campo, { type: 'number', min: 0, value: feito });
        rotulo.append(campo, el('span', unidade.toLowerCase()));
        // A API guarda o progresso total do curso e soma a diferença no registro do dia escolhido.
        const salvar = () => acao(() => api('PUT', `/api/cursos/${curso.id}/progresso`,
            { progresso: curso.progresso + Number(campo.value) - feito, data: selecionado }));
        campo.onkeydown = e => { if (e.key === 'Enter') salvar(); };
        linha.append(rotulo, botao('Salvar', 'primario', salvar));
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
    const concluir = () => acao(() => api('PUT', `/api/metas/${meta.id}/concluir`));
    if (curso.progresso >= meta.valorAlvo) {
        // Alvo atingido: oferece concluir e já abrir o cadastro da próxima meta deste curso.
        const botoes = el('span', undefined, 'botoes');
        botoes.append(
            botao('Concluir e criar a próxima', 'primario pequeno', async () => {
                if (await concluir()) novaMeta(curso.id);
            }, `Concluir a meta ${titulo} e criar a próxima`),
            botao('Concluir', 'secundario pequeno', concluir, `Concluir a meta ${titulo}`));
        base.append(el('span', `🎉 Meta alcançada · ${curso.progresso} de ${meta.valorAlvo} ${unidade}`, 'alcancada'), botoes);
    } else {
        base.append(el('span', `${curso.progresso} de ${meta.valorAlvo} ${unidade} · até ${formatarData(meta.dataLimite, false)}`),
            botao('✓ Concluir', 'primario pequeno', concluir, `Concluir a meta ${titulo}`));
    }

    cartao.append(topo, barra, base);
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
            botao('✎', 'icone', () => editarCurso(c), `Editar o curso ${c.nome}`));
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

async function recarregar() {
    const minha = ++leitura;
    const agora = new Date();
    const hojeIso = paraIso(agora);
    const atual = inicioDaSemana(agora);
    const datas = visao === 'mes'
        ? diasDoMes(agora)
        : diasDaSemana(new Date(atual.getFullYear(), atual.getMonth(), atual.getDate() + 7 * deslocamento));
    if (!datas.includes(selecionado)) selecionado = datas.includes(hojeIso) ? hojeIso : datas[0];

    // shortcut: a sequência só olha 60 dias para trás; se passar disso, buscar um período maior.
    const antes = paraIso(new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() - 60));
    const [cursos, rodizio, avisos, calendario, historico] = await Promise.all([
        api('GET', '/api/cursos'), api('GET', '/api/rodizio'), api('GET', `/api/avisos?data=${hojeIso}`),
        api('GET', `/api/calendario?de=${datas[0]}&ate=${datas.at(-1)}`),
        api('GET', `/api/calendario?de=${antes}&ate=${hojeIso}`),
    ]);
    if (minha !== leitura) return; // trocaram de semana ou de visão enquanto esta leitura chegava

    const comSituacao = ({ dias, inicio }) => dias.map(({ data, hoje, feito }) => {
        const cursoId = hoje.curso?.id ?? null;
        const situacao = situacaoDoDia(data, hojeIso, cursoId, feito, inicio[cursoId]);
        // Curso sem meta aberta (terminado): não há o que perder.
        return { data, hoje, feito, situacao: situacao === 'perdido' && !hoje.meta ? null : situacao };
    });
    estado = {
        cursos, rodizio, hojeIso, dias: comSituacao(calendario),
        sequencia: sequencia(comSituacao(historico).map(d => d.situacao)),
    };
    document.getElementById('semana-atual').disabled = deslocamento === 0;
    document.querySelector('.navegacao').hidden = visao === 'mes';
    document.getElementById('dias-semana').hidden = visao !== 'mes';
    document.querySelector('h1').textContent = visao === 'mes' ? 'Meu mês' : 'Minha semana';
    document.getElementById('ver-semana').setAttribute('aria-pressed', visao === 'semana');
    document.getElementById('ver-mes').setAttribute('aria-pressed', visao === 'mes');

    desenharAvisos(avisos);
    desenharSemana();
    desenharJanela();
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

recarregar().catch(mostrarErro);
