package br.com.planner.repositorio;

import br.com.planner.dominio.Meta;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.List;

@Repository
public class MetaRepository {

    // INSERT de uma meta.
    // Os "?" nesta ordem: curso_id, descricao, valor_alvo, data_limite, concluida.
    private static final String INSERIR = "INSERT INTO meta (curso_id, descricao, valor_alvo, data_limite, concluida) VALUES (?, ?, ?, ?, ?)";

    // SELECT das metas NÃO concluídas de um curso, da menor data_limite para a maior.
    // Um "?": curso_id.
    private static final String ABERTAS_DO_CURSO = "SELECT * FROM meta WHERE curso_id = ? AND concluida = FALSE ORDER BY data_limite";

    // SELECT das metas NÃO concluídas com data_limite menor ou igual à data, ordenadas por data_limite.
    // Um "?": a data.
    private static final String ABERTAS_ATE_DATA = "SELECT * FROM meta WHERE concluida = FALSE AND data_limite <= ? ORDER BY data_limite";

    // Todas as metas de um curso (abertas e concluídas), pela data_limite. Um "?": curso_id.
    private static final String TODAS_DO_CURSO = "SELECT * FROM meta WHERE curso_id = ? ORDER BY data_limite";

    // UPDATE que marca a meta como concluída. Um "?": id_meta.
    private static final String CONCLUIR = "UPDATE meta SET concluida = TRUE WHERE id_meta = ?";

    // UPDATE dos campos editáveis (não mexe em concluida).
    // Os "?" nesta ordem: curso_id, descricao, valor_alvo, data_limite, id_meta.
    private static final String ATUALIZAR = "UPDATE meta SET curso_id = ?, descricao = ?, valor_alvo = ?, data_limite = ? WHERE id_meta = ?";

    // DELETE de uma meta. Um "?": id_meta.
    private static final String EXCLUIR = "DELETE FROM meta WHERE id_meta = ?";

    private final JdbcTemplate jdbc;

    public MetaRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // DATE do banco vira LocalDate com toLocalDate().
    private static final RowMapper<Meta> MAPEADOR = (rs, numLinha) -> new Meta(
            rs.getLong("id_meta"),
            rs.getLong("curso_id"),
            rs.getString("descricao"),
            rs.getInt("valor_alvo"),
            rs.getDate("data_limite").toLocalDate(),
            rs.getBoolean("concluida"));

    public List<Meta> todasDoCurso(long cursoId) {
        return jdbc.query(TODAS_DO_CURSO, MAPEADOR, cursoId);
    }

    public Meta salvar(Meta m) {
        KeyHolder chave = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(INSERIR, Statement.RETURN_GENERATED_KEYS);
            ps.setLong(1, m.getCursoId());
            ps.setString(2, m.getDescricao());
            ps.setInt(3, m.getValorAlvo());
            ps.setDate(4, Date.valueOf(m.getDataLimite()));
            ps.setBoolean(5, m.isConcluido());
            return ps;
        }, chave);
        // Meta não tem setId, então devolvemos uma cópia com o id gerado.
        return new Meta(chave.getKey().longValue(), m.getCursoId(), m.getDescricao(),
                m.getValorAlvo(), m.getDataLimite(), m.isConcluido());
    }

    public List<Meta> abertasDoCurso(long cursoId) {
        return jdbc.query(ABERTAS_DO_CURSO, MAPEADOR, cursoId);
    }

    public List<Meta> abertasAteData(LocalDate limite) {
        return jdbc.query(ABERTAS_ATE_DATA, MAPEADOR, Date.valueOf(limite));
    }

    public void concluir(long id) {
        jdbc.update(CONCLUIR, id);
    }

    // Devolve false se a meta não existia (nenhuma linha alterada).
    public boolean atualizar(Meta m) {
        return jdbc.update(ATUALIZAR, m.getCursoId(), m.getDescricao(), m.getValorAlvo(),
                Date.valueOf(m.getDataLimite()), m.getId()) > 0;
    }

    public boolean excluir(long id) {
        return jdbc.update(EXCLUIR, id) > 0;
    }
}
