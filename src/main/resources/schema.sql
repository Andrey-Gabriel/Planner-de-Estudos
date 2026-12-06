CREATE TABLE IF NOT EXISTS curso(
id_curso		INT AUTO_INCREMENT PRIMARY KEY,
nome 		VARCHAR(100) NOT NULL,
plataforma	VARCHAR(100),
unidade 	VARCHAR(100),
total 		INT NOT NULL,
progresso	INT NOT NULL DEFAULT(0),
ativo		BOOL NOT NULL DEFAULT(TRUE),

CONSTRAINT chk_progresso CHECK (progresso >= 0 AND progresso <= total)
);

CREATE TABLE IF NOT EXISTS rodizio(
dia_semana	SMALLINT PRIMARY KEY,
curso_id	INT NOT NULL,
CONSTRAINT chk_dia_semana CHECK (dia_semana BETWEEN 1 AND 7),
CONSTRAINT fk_rodizio_curso FOREIGN KEY (curso_id) REFERENCES curso (id_curso)
);

CREATE TABLE IF NOT EXISTS meta (
id_meta		INT AUTO_INCREMENT PRIMARY KEY,
curso_id	INT NOT NULL,
descricao 	VARCHAR(255) NULL,
valor_alvo	INT NOT NULL,
data_limite DATE NOT NULL,
concluida	BOOL NOT NULL DEFAULT(FALSE),

CONSTRAINT fk_meta_curso FOREIGN KEY (curso_id) REFERENCES curso (id_curso)
);

-- Quanto foi estudado de cada curso em cada dia (a soma dos avanços salvos naquele dia).
CREATE TABLE IF NOT EXISTS registro (
curso_id	INT NOT NULL,
data		DATE NOT NULL,
quantidade	INT NOT NULL,

PRIMARY KEY (curso_id, data),
CONSTRAINT fk_registro_curso FOREIGN KEY (curso_id) REFERENCES curso (id_curso)
);


-- Cada mudança do rodízio, com a data a partir da qual vale. curso_id NULL = dia livre.
-- A tabela rodizio continua sendo "o rodízio de agora"; esta só serve para saber o curso de uma data passada.
CREATE TABLE IF NOT EXISTS rodizio_historico (
dia_semana	SMALLINT NOT NULL,
desde		DATE NOT NULL,
curso_id	INT NULL,

PRIMARY KEY (dia_semana, desde),
CONSTRAINT chk_historico_dia CHECK (dia_semana BETWEEN 1 AND 7),
CONSTRAINT fk_historico_curso FOREIGN KEY (curso_id) REFERENCES curso (id_curso)
);

-- Dias de folga planejada (viagem, prova, doença): não contam como perdidos nem quebram a sequência.
CREATE TABLE IF NOT EXISTS folga (
data		DATE PRIMARY KEY
);

-- Anotação de uma sessão ("parei na aula 112"). ON DELETE CASCADE: excluir o curso apaga as anotações dele.
CREATE TABLE IF NOT EXISTS anotacao (
curso_id	INT NOT NULL,
data		DATE NOT NULL,
texto		VARCHAR(255) NOT NULL,

PRIMARY KEY (curso_id, data),
CONSTRAINT fk_anotacao_curso FOREIGN KEY (curso_id) REFERENCES curso (id_curso) ON DELETE CASCADE
);

-- Minutos de estudo de um curso num dia (o cronômetro da tela Hoje). Várias sessões no mesmo dia somam.
CREATE TABLE IF NOT EXISTS sessao (
curso_id	INT NOT NULL,
data		DATE NOT NULL,
minutos		INT NOT NULL,

PRIMARY KEY (curso_id, data),
CONSTRAINT chk_minutos CHECK (minutos >= 0),
CONSTRAINT fk_sessao_curso FOREIGN KEY (curso_id) REFERENCES curso (id_curso) ON DELETE CASCADE
);
