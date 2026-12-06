package br.com.planner.repositorio;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Date;
import java.time.LocalDate;
import java.util.List;

@Repository
public class SessaoRepository {

    // Uma linha da tabela sessao: minutos estudados de um curso num dia.
    public record Sessao(long cursoId, LocalDate data, int minutos) {}

    // Soma os minutos no dia; se ainda não existe linha para (curso, data), cria. Os "?": curso_id, data, minutos, minutos.
    private static final String SOMAR = "INSERT INTO sessao (curso_id, data, minutos) VALUES (?, ?, ?) "
            + "ON DUPLICATE KEY UPDATE minutos = minutos + ?";
    private static final String DO_PERIODO = "SELECT curso_id, data, minutos FROM sessao WHERE data BETWEEN ? AND ?";

    private final JdbcTemplate jdbc;

    public SessaoRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void somar(long cursoId, LocalDate data, int minutos) {
        jdbc.update(SOMAR, cursoId, Date.valueOf(data), minutos, minutos);
    }

    public List<Sessao> doPeriodo(LocalDate de, LocalDate ate) {
        return jdbc.query(DO_PERIODO, (rs, n) -> new Sessao(
                rs.getLong("curso_id"), rs.getDate("data").toLocalDate(), rs.getInt("minutos")),
                Date.valueOf(de), Date.valueOf(ate));
    }
}
