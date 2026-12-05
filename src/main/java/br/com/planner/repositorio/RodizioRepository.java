package br.com.planner.repositorio;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.DayOfWeek;
import java.util.EnumMap;
import java.util.Map;
import java.util.Optional;

// No banco, o dia da semana é o número de DayOfWeek.getValue(): 1 = segunda ... 7 = domingo.
@Repository
public class RodizioRepository {

    // INSERT ... ON DUPLICATE KEY UPDATE. Se o dia já tiver curso, troca o curso.
    // Os "?" nesta ordem: dia_semana, curso_id.
    private static final String DEFINIR = "INSERT INTO rodizio (dia_semana, curso_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE curso_id = VALUES(curso_id)";

    // SELECT do curso_id do rodízio de um dia. Um "?": dia_semana.
    private static final String CURSO_DO_DIA = "SELECT curso_id FROM rodizio WHERE dia_semana = ?";

    // SELECT de dia_semana e curso_id de todo o rodízio. Sem "?".
    private static final String LISTAR = "SELECT dia_semana, curso_id FROM rodizio";

    // DELETE do rodízio de um dia. Um "?": dia_semana.
    private static final String LIMPAR = "DELETE FROM rodizio WHERE dia_semana = ?";

    private final JdbcTemplate jdbc;

    public RodizioRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void definir(DayOfWeek dia, long cursoId) {
        jdbc.update(DEFINIR, dia.getValue(), cursoId);
    }

    public Optional<Long> cursoDoDia(DayOfWeek dia) {
        return jdbc.queryForList(CURSO_DO_DIA, Long.class, dia.getValue()).stream().findFirst();
    }

    public Map<DayOfWeek, Long> listar() {
        // EnumMap mantém os dias em ordem (segunda primeiro).
        Map<DayOfWeek, Long> rodizio = new EnumMap<>(DayOfWeek.class);
        jdbc.query(LISTAR, rs -> {
            rodizio.put(DayOfWeek.of(rs.getInt("dia_semana")), rs.getLong("curso_id"));
        });
        return rodizio;
    }

    public void limpar(DayOfWeek dia) {
        jdbc.update(LIMPAR, dia.getValue());
    }
}
