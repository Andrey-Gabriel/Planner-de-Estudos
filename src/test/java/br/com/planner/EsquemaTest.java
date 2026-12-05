package br.com.planner;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

// @SpringBootTest sobe a aplicação inteira (incluindo a execução do schema.sql)
// e @ActiveProfiles("test") faz ela usar o banco planner_test.
@SpringBootTest
@ActiveProfiles("test")
class EsquemaTest {

    @Autowired
    JdbcTemplate jdbc;

    @BeforeEach
    void limpaTabelas() {
        // Ordem importa: primeiro quem aponta para curso (chaves estrangeiras), depois curso.
        jdbc.update("DELETE FROM rodizio_historico");
        jdbc.update("DELETE FROM rodizio");
        jdbc.update("DELETE FROM registro");
        jdbc.update("DELETE FROM meta");
        jdbc.update("DELETE FROM curso");
    }

    @Test
    void insereCursoEMetaERelacionaPorChave() {
        jdbc.update("INSERT INTO curso (nome, plataforma, unidade, total, progresso, ativo) VALUES (?, ?, ?, ?, ?, ?)",
                "Java COMPLETO", "Udemy", "aulas", 400, 112, true);
        Long cursoId = jdbc.queryForObject("SELECT id_curso FROM curso WHERE nome = ?", Long.class, "Java COMPLETO");

        jdbc.update("INSERT INTO meta (curso_id, descricao, valor_alvo, data_limite, concluida) VALUES (?, ?, ?, ?, ?)",
                cursoId, "Terminar a seção de POO", 150, java.sql.Date.valueOf("2026-12-20"), false);

        String nomeDoCursoDaMeta = jdbc.queryForObject(
                "SELECT c.nome FROM meta m JOIN curso c ON c.id_curso = m.curso_id WHERE m.descricao = ?",
                String.class, "Terminar a seção de POO");
        assertEquals("Java COMPLETO", nomeDoCursoDaMeta);
    }

    @Test
    void rejeitaProgressoMaiorQueTotal() {
        assertThrows(DataIntegrityViolationException.class, () ->
                jdbc.update("INSERT INTO curso (nome, plataforma, unidade, total, progresso, ativo) VALUES (?, ?, ?, ?, ?, ?)",
                        "Curso inválido", "Udemy", "aulas", 10, 11, true));
    }
}
