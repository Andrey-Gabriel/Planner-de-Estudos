package br.com.planner.repositorio;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Date;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.EnumMap;
import java.util.List;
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

    // Na primeira mudança de um dia, guarda o curso que estava lá como válido "desde sempre" (1000-01-01).
    // Só insere se o dia ainda não tem histórico. Os "?": dia_semana (no SELECT), dia_semana (no rodizio), dia_semana (no NOT EXISTS).
    private static final String GUARDAR_ANTIGO = "INSERT INTO rodizio_historico (dia_semana, desde, curso_id) "
            + "SELECT ?, '1000-01-01', (SELECT curso_id FROM rodizio WHERE dia_semana = ?) FROM DUAL "
            + "WHERE NOT EXISTS (SELECT 1 FROM rodizio_historico WHERE dia_semana = ?)";

    // Registra a mudança. Duas mudanças no mesmo dia: fica a última. Os "?": dia_semana, desde, curso_id (pode ser NULL).
    private static final String REGISTRAR = "INSERT INTO rodizio_historico (dia_semana, desde, curso_id) VALUES (?, ?, ?) "
            + "ON DUPLICATE KEY UPDATE curso_id = VALUES(curso_id)";

    // A mudança mais recente que já valia na data. Os "?": dia_semana, data.
    private static final String CURSO_EM = "SELECT curso_id FROM rodizio_historico WHERE dia_semana = ? AND desde <= ? "
            + "ORDER BY desde DESC LIMIT 1";

    private final JdbcTemplate jdbc;

    public RodizioRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // @Transactional aqui também: chamar o método de baixo pelo "this" não passa pelo Spring.
    @Transactional
    public void definir(DayOfWeek dia, long cursoId) {
        definir(dia, cursoId, LocalDate.now());
    }

    // @Transactional: o histórico e o rodízio atual mudam juntos.
    @Transactional
    public void definir(DayOfWeek dia, long cursoId, LocalDate desde) {
        registrarMudanca(dia, cursoId, desde);
        jdbc.update(DEFINIR, dia.getValue(), cursoId);
    }

    private void registrarMudanca(DayOfWeek dia, Long cursoId, LocalDate desde) {
        int d = dia.getValue();
        jdbc.update(GUARDAR_ANTIGO, d, d, d); // precisa rodar antes de mudar a tabela rodizio
        jdbc.update(REGISTRAR, d, Date.valueOf(desde), cursoId);
    }

    // O curso de uma data: o histórico daquela época; se o dia nunca mudou, o rodízio atual.
    public Optional<Long> cursoEm(LocalDate data) {
        DayOfWeek dia = data.getDayOfWeek();
        List<Optional<Long>> achado = jdbc.query(CURSO_EM,
                (rs, n) -> Optional.ofNullable(rs.getObject("curso_id", Long.class)), dia.getValue(), Date.valueOf(data));
        return achado.isEmpty() ? cursoDoDia(dia) : achado.get(0);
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

    @Transactional
    public void limpar(DayOfWeek dia) {
        limpar(dia, LocalDate.now());
    }

    @Transactional
    public void limpar(DayOfWeek dia, LocalDate desde) {
        registrarMudanca(dia, null, desde);
        jdbc.update(LIMPAR, dia.getValue());
    }
}
