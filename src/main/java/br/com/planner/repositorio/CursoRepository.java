package br.com.planner.repositorio;

import br.com.planner.dominio.Curso;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

import java.sql.PreparedStatement;
import java.sql.Statement;
import java.util.List;
import java.util.Optional;

@Repository
public class CursoRepository {

    // INSERT de um curso. Os "?" nesta ordem: nome, plataforma, unidade, total, progresso, ativo.
    private static final String INSERIR = "INSERT INTO curso (nome, plataforma, unidade, total, progresso, ativo) VALUES (?, ?, ?, ?, ?, ?)";

    // SELECT de todas as colunas de curso, filtrando pelo id. Um "?": o id.
    private static final String BUSCAR_POR_ID = "SELECT * FROM curso WHERE id_curso = ?";

    // SELECT de todas as colunas de curso, ordenado por nome. Sem "?".
    private static final String LISTAR = "SELECT * FROM curso ORDER BY nome";

    // UPDATE do progresso de um curso. Os "?" nesta ordem: progresso, id.
    private static final String ATUALIZAR_PROGRESSO = "UPDATE curso SET progresso = ? WHERE id_curso = ?";

    private final JdbcTemplate jdbc;

    public CursoRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // Transforma uma linha do resultado do SELECT num objeto Curso.
    private static final RowMapper<Curso> MAPEADOR = (rs, numLinha) -> new Curso(
            rs.getLong("id_curso"),
            rs.getString("nome"),
            rs.getString("plataforma"),
            rs.getString("unidade"),
            rs.getInt("total"),
            rs.getInt("progresso"),
            rs.getBoolean("ativo"));

    public Curso salvar(Curso c) {
        // O KeyHolder recebe o id que o AUTO_INCREMENT do MySQL gerou.
        KeyHolder chave = new GeneratedKeyHolder();
        jdbc.update(con -> {
            PreparedStatement ps = con.prepareStatement(INSERIR, Statement.RETURN_GENERATED_KEYS);
            ps.setString(1, c.getNome());
            ps.setString(2, c.getPlataforma());
            ps.setString(3, c.getUnidade());
            ps.setInt(4, c.getTotal());
            ps.setInt(5, c.getProgresso());
            ps.setBoolean(6, c.isAtivo());
            return ps;
        }, chave);
        c.setId(chave.getKey().longValue());
        return c;
    }

    public Optional<Curso> buscarPorId(long id) {
        // query devolve uma lista; ela fica vazia se o id não existir.
        return jdbc.query(BUSCAR_POR_ID, MAPEADOR, id).stream().findFirst();
    }

    public List<Curso> listar() {
        return jdbc.query(LISTAR, MAPEADOR);
    }

    public void atualizarProgresso(long id, int progresso) {
        jdbc.update(ATUALIZAR_PROGRESSO, progresso, id);
    }
}
