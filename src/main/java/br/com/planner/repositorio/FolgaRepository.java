package br.com.planner.repositorio;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Date;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;

@Repository
public class FolgaRepository {

    // INSERT IGNORE: marcar duas vezes o mesmo dia não dá erro.
    private static final String MARCAR = "INSERT IGNORE INTO folga (data) VALUES (?)";
    private static final String DESMARCAR = "DELETE FROM folga WHERE data = ?";
    private static final String DO_PERIODO = "SELECT data FROM folga WHERE data BETWEEN ? AND ?";

    private final JdbcTemplate jdbc;

    public FolgaRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void marcar(LocalDate data) {
        jdbc.update(MARCAR, Date.valueOf(data));
    }

    public void desmarcar(LocalDate data) {
        jdbc.update(DESMARCAR, Date.valueOf(data));
    }

    public Set<LocalDate> doPeriodo(LocalDate de, LocalDate ate) {
        return new HashSet<>(jdbc.query(DO_PERIODO, (rs, n) -> rs.getDate("data").toLocalDate(),
                Date.valueOf(de), Date.valueOf(ate)));
    }
}
