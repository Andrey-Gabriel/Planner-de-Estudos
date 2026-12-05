package br.com.planner.repositorio;

import br.com.planner.dominio.Curso;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class CursoRepositoryTest {

    @Autowired JdbcTemplate jdbc;
    @Autowired CursoRepository cursos;

    @BeforeEach
    void limpaTabelas() {
        jdbc.update("DELETE FROM rodizio");
        jdbc.update("DELETE FROM meta");
        jdbc.update("DELETE FROM curso");
    }

    Curso novo(String nome) {
        return new Curso(null, nome, "Udemy", "aulas", 400, 112, true);
    }

    @Test
    void salvaEBuscaPorId() {
        Curso salvo = cursos.salvar(novo("Java COMPLETO"));
        assertNotNull(salvo.getId());

        Curso lido = cursos.buscarPorId(salvo.getId()).orElseThrow();
        assertEquals("Java COMPLETO", lido.getNome());
        assertEquals("Udemy", lido.getPlataforma());
        assertEquals("aulas", lido.getUnidade());
        assertEquals(400, lido.getTotal());
        assertEquals(112, lido.getProgresso());
        assertTrue(lido.isAtivo());
    }

    @Test
    void buscarIdInexistenteDevolveVazio() {
        assertTrue(cursos.buscarPorId(999_999).isEmpty());
    }

    @Test
    void listaTodosOsCursos() {
        cursos.salvar(novo("Java COMPLETO"));
        cursos.salvar(novo("CNH"));

        List<Curso> todos = cursos.listar();
        assertEquals(2, todos.size());
    }

    @Test
    void atualizaProgresso() {
        Curso salvo = cursos.salvar(novo("Java COMPLETO"));

        cursos.atualizarProgresso(salvo.getId(), 200);

        assertEquals(200, cursos.buscarPorId(salvo.getId()).orElseThrow().getProgresso());
    }
}
