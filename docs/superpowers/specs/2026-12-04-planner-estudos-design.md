# Planner de Estudos das Férias — Design

Data: 2026-12-04 · Autor: Andrey · Tamanho: projeto (design completo)

## Intenção e porquê

Andrey tem vários cursos para estudar nas férias e quer abrir um app e ver **o que estudar hoje**, sem ter que decidir. O que mais atrapalha, nas palavras dele, é **preguiça e falta de tempo**. O projeto também serve para **praticar o que estudou no semestre** (Java, POO, SQL).

## Cursos a cadastrar (situação em 04/12/2026)

| Curso | Onde | Situação |
|---|---|---|
| Java COMPLETO, POO + Projetos | Udemy | 28% |
| Inglês Rápido, do Básico à Fluência | Udemy | 1% |
| Python 3, do básico ao avançado | Udemy | 1% |
| CNH do Brasil (teórico) | eadcnh.bsa.estaleiro.serpro.gov.br | 9 de 16 etapas (módulos 1 e 2 concluídos, módulo 3 com 1/4, módulo 4 com 0/4), depois certificado e simulado |
| Desenvolvimento Web Completo | Udemy | 79%, mas já foi concluído; os 21% são aulas novas adicionadas depois |

Observação: a prova da CNH ainda **não foi marcada**, então não há prazo duro. A meta dela é de pé, e deve ser ajustada quando a data sair.

## Comportamento (decidido por Andrey)

- **Rodízio fixo por dia da semana.** Exemplo: seg Java, ter Inglês, qua Python, qui CNH.
- **Metas com data.** Cada curso pode ter metas do tipo "terminar tal parte até tal dia".
- **Tela do dia.** Mostra o curso do dia e a meta mais próxima dele.
- **Aviso de prazo.** O app avisa quando o dia da meta está chegando.
- **Dia perdido.** O app não faz nada: pula e segue o rodízio.

## Metas, não-metas e anti-metas

**Metas:** saber o que estudar hoje sem decidir; metas com data visíveis; aviso de prazo; Andrey praticar backend em Java e SQL.

**Não-metas (primeira versão):** integração automática com a Udemy ou com a plataforma da CNH (o progresso é atualizado à mão); login e vários usuários; hospedagem no homelab (por enquanto roda na máquina dele); app de celular nativo; replanejamento automático de dias pulados.

**Anti-metas (seria fracasso mesmo funcionando):** um plano irreal que vira culpa; gastar as férias montando infraestrutura em vez de estudar.

## Abordagens consideradas

- **A) Site simples (HTML + JS) com dados no navegador.** Mais rápido, mas o aviso de prazo é pouco confiável sem servidor.
- **B) App desktop em Java (JavaFX) com SQLite.** Usa Java, mas só funciona com o PC aberto e a interface dá mais trabalho.
- **C) Backend em Java (Spring Boot + banco SQL) com tela web.** Mais completo e permite avisos de verdade; é o mais trabalhoso.

**Escolhida por Andrey: C**, porque ele quer praticar o que estudou. Hospedagem no homelab fica de fora por ora.

## Divisão de trabalho (proposta do Claude, a confirmar)

Andrey ainda **não estudou Spring Boot** e pediu que essa parte fique com a IA. A divisão segue o que ele já estudou:

- **Andrey escreve** o que viu no semestre, guiado por perguntas e esqueletos em pseudocódigo, e não por código completo, que é como ele aprende melhor: modelagem e script SQL em MySQL (tabelas, chaves, consultas), classes de domínio em Java com POO (`Curso`, `Meta`, `Rodizio`) e a regra do cálculo de ritmo por sessão.
- **Claude escreve** a parte de Spring Boot (configuração, controllers da API, ligação com o banco) e a tela web. O código vai comentado, para Andrey poder aprender Spring lendo.

## Parte técnica (proposta do Claude)

**Stack:** Java + Spring Boot + Spring JDBC (`JdbcTemplate`, SQL escrito à mão, já que Andrey estudou SQL e não JPA), banco **MySQL 8.0** (o mesmo do trabalho do cinema), tela web simples servida junto pelo Spring Boot.

**Entidades:**
- `Curso`: nome, plataforma, unidade (aulas, etapas ou módulos), total, progresso atual, ativo.
- `Rodizio`: dia da semana → curso.
- `Meta`: curso, descrição, valor alvo de progresso, data limite, concluída.

**Regras:**
- Curso ativo sem dia no rodízio fica de fora do plano (caso do Dev Web: opcional, prioridade baixa).
- **Ritmo por sessão** (proposta): `(alvo − progresso atual) ÷ nº de vezes que o dia daquele curso ainda cai até a data limite`. Isso mostra "hoje: ~N aulas".
- **Aviso:** meta não concluída com prazo em até 3 dias (valor ajustável).

**Endpoint central:** `GET /hoje` → curso do dia, meta mais próxima e ritmo por sessão.

## Fases

1. CRUD de cursos, rodízio e metas (backend + banco).
2. `GET /hoje` com o cálculo de ritmo.
3. Tela web (Claude).
4. Avisos: primeiro um alerta na tela; depois, opcional, uma tarefa agendada (`@Scheduled`) que manda mensagem por Telegram.

## Fica a cargo de quem for construir

Nomes de pacotes e endpoints; modelagem exata das tabelas; como rodar o MySQL localmente (instalado ou em contêiner); formato dos avisos.

## Em aberto

- Data da prova da CNH (ainda não marcada).
- Se o Dev Web entra no rodízio ou fica só como opcional.
- Se o aviso por Telegram entra na primeira versão ou depois.
