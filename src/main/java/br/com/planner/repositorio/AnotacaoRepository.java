package br.com.planner.repositorio;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Date;
import java.time.LocalDate;
import java.util.List;

@Repository
public class AnotacaoRepository {

    // Uma linha da tabela anotacao.
    public record Anotacao(long cursoId, LocalDate data, String texto) {}

    // Cria ou troca a anotação do dia. Os "?": curso_id, data, texto.
    private static final String SALVAR = "INSERT INTO anotacao (curso_id, data, texto) VALUES (?, ?, ?) "
            + "ON DUPLICATE KEY UPDATE texto = VALUES(texto)";
    private static final String APAGAR = "DELETE FROM anotacao WHERE curso_id = ? AND data = ?";
    private static final String DO_CURSO = "SELECT curso_id, data, texto FROM anotacao WHERE curso_id = ? ORDER BY data DESC";
    private static final String DO_PERIODO = "SELECT curso_id, data, texto FROM anotacao WHERE data BETWEEN ? AND ?";

    private final JdbcTemplate jdbc;

    public AnotacaoRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // Texto vazio apaga a anotação.
    public void salvar(long cursoId, LocalDate data, String texto) {
        if (texto == null || texto.isBlank()) {
            jdbc.update(APAGAR, cursoId, Date.valueOf(data));
        } else {
            jdbc.update(SALVAR, cursoId, Date.valueOf(data), texto.strip());
        }
    }

    // Mais recente primeiro (o diário do curso).
    public List<Anotacao> doCurso(long cursoId) {
        return jdbc.query(DO_CURSO, (rs, n) -> new Anotacao(
                rs.getLong("curso_id"), rs.getDate("data").toLocalDate(), rs.getString("texto")), cursoId);
    }

    public List<Anotacao> doPeriodo(LocalDate de, LocalDate ate) {
        return jdbc.query(DO_PERIODO, (rs, n) -> new Anotacao(
                rs.getLong("curso_id"), rs.getDate("data").toLocalDate(), rs.getString("texto")),
                Date.valueOf(de), Date.valueOf(ate));
    }
}
