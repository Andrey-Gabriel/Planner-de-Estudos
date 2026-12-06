package br.com.planner.repositorio;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Date;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Repository
public class RegistroRepository {

    // Soma no registro do dia; se ainda não existe linha para (curso, data), cria com a quantidade.
    // GREATEST(0, ...) impede dia negativo: corrigir hoje um erro digitado ontem zera hoje, não "desfaz" ontem.
    // Os "?" nesta ordem: curso_id, data, quantidade. VALUES(quantidade) é o valor que tentamos inserir.
    private static final String SOMAR = "INSERT INTO registro (curso_id, data, quantidade) VALUES (?, ?, GREATEST(0, ?)) "
            + "ON DUPLICATE KEY UPDATE quantidade = GREATEST(0, quantidade + ?)";

    // Registros entre duas datas (incluídas). Os "?": de, ate.
    private static final String DO_PERIODO = "SELECT curso_id, data, quantidade FROM registro "
            + "WHERE data BETWEEN ? AND ? ORDER BY data, curso_id";

    // Todos os registros de um curso, por data. Um "?": curso_id.
    private static final String DO_CURSO = "SELECT curso_id, data, quantidade FROM registro WHERE curso_id = ? ORDER BY data";

    // O primeiro dia com registro de cada curso.
    private static final String INICIO_POR_CURSO = "SELECT curso_id, MIN(data) AS inicio FROM registro GROUP BY curso_id";

    // Quanto foi estudado de um curso num dia (0 se não há registro). Os "?": curso_id, data.
    private static final String DO_DIA = "SELECT COALESCE(SUM(quantidade), 0) FROM registro WHERE curso_id = ? AND data = ?";

    private final JdbcTemplate jdbc;

    public RegistroRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void somar(long cursoId, LocalDate data, int delta) {
        jdbc.update(SOMAR, cursoId, Date.valueOf(data), delta, delta);
    }

    public int doDia(long cursoId, LocalDate data) {
        return jdbc.queryForObject(DO_DIA, Integer.class, cursoId, Date.valueOf(data));
    }

    public List<Registro> doPeriodo(LocalDate de, LocalDate ate) {
        return jdbc.query(DO_PERIODO, (rs, n) -> new Registro(
                rs.getLong("curso_id"), rs.getDate("data").toLocalDate(), rs.getInt("quantidade")),
                Date.valueOf(de), Date.valueOf(ate));
    }

    public List<Registro> doCurso(long cursoId) {
        return jdbc.query(DO_CURSO, (rs, n) -> new Registro(
                rs.getLong("curso_id"), rs.getDate("data").toLocalDate(), rs.getInt("quantidade")), cursoId);
    }

    public Map<Long, LocalDate> inicioPorCurso() {
        Map<Long, LocalDate> inicio = new HashMap<>();
        jdbc.query(INICIO_POR_CURSO, rs -> {
            inicio.put(rs.getLong("curso_id"), rs.getDate("inicio").toLocalDate());
        });
        return inicio;
    }
}
