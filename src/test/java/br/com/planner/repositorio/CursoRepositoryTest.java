package br.com.planner.repositorio;

import br.com.planner.dominio.Curso;
import br.com.planner.dominio.Meta;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class CursoRepositoryTest {

    @Autowired JdbcTemplate jdbc;
    @Autowired CursoRepository cursos;
    @Autowired RodizioRepository rodizio;
    @Autowired MetaRepository metas;

    @BeforeEach
    void limpaTabelas() {
        jdbc.update("DELETE FROM rodizio_historico");
        jdbc.update("DELETE FROM rodizio");
        jdbc.update("DELETE FROM registro");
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

    @Test
    void atualizaTodosOsCampos() {
        Curso salvo = cursos.salvar(novo("Java COMPLETO"));

        cursos.atualizar(new Curso(salvo.getId(), "Java 21", "Alura", "módulos", 50, 10, false));

        Curso lido = cursos.buscarPorId(salvo.getId()).orElseThrow();
        assertEquals("Java 21", lido.getNome());
        assertEquals("Alura", lido.getPlataforma());
        assertEquals("módulos", lido.getUnidade());
        assertEquals(50, lido.getTotal());
        assertEquals(10, lido.getProgresso());
        assertFalse(lido.isAtivo());
    }

    @Test
    void excluirApagaRodizioEMetasDoCurso() {
        long a = cursos.salvar(novo("A")).getId();
        long b = cursos.salvar(novo("B")).getId();
        rodizio.definir(DayOfWeek.TUESDAY, a);
        rodizio.definir(DayOfWeek.WEDNESDAY, b);
        LocalDate prazo = LocalDate.of(2026, 12, 19);
        metas.salvar(new Meta(null, a, "a1", 150, prazo, false));
        metas.salvar(new Meta(null, a, "a2", 160, prazo, false));
        metas.salvar(new Meta(null, b, "b1", 170, prazo, false));

        assertTrue(cursos.excluir(a));

        assertTrue(cursos.buscarPorId(a).isEmpty());
        assertTrue(rodizio.cursoDoDia(DayOfWeek.TUESDAY).isEmpty());
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM meta WHERE curso_id = ?", Integer.class, a));
        // o outro curso fica intacto
        assertEquals(b, rodizio.cursoDoDia(DayOfWeek.WEDNESDAY).orElseThrow());
        assertEquals(1, metas.abertasDoCurso(b).size());
    }

    @Test
    void excluirInexistenteDevolveFalse() {
        assertFalse(cursos.excluir(999_999));
    }
}
