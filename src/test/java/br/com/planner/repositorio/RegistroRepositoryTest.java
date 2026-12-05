package br.com.planner.repositorio;

import br.com.planner.dominio.Curso;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class RegistroRepositoryTest {

    @Autowired JdbcTemplate jdbc;
    @Autowired CursoRepository cursos;
    @Autowired RegistroRepository registros;

    long java;
    final LocalDate seg = LocalDate.of(2026, 12, 7);

    @BeforeEach
    void preparaCurso() {
        jdbc.update("DELETE FROM registro");
        jdbc.update("DELETE FROM rodizio_historico");
        jdbc.update("DELETE FROM rodizio");
        jdbc.update("DELETE FROM meta");
        jdbc.update("DELETE FROM curso");
        java = cursos.salvar(new Curso(null, "Java COMPLETO", "Udemy", "aulas", 400, 0, true)).getId();
    }

    @Test
    void somarAcumulaNoMesmoDia() {
        registros.somar(java, seg, 5);
        registros.somar(java, seg, 3);
        assertEquals(List.of(new Registro(java, seg, 8)), registros.doPeriodo(seg, seg));
        registros.somar(java, seg, -2);
        assertEquals(6, registros.doPeriodo(seg, seg).get(0).quantidade());
    }

    @Test
    void doPeriodoFiltraDatas() {
        registros.somar(java, seg.minusDays(1), 1);
        registros.somar(java, seg, 2);
        registros.somar(java, seg.plusDays(7), 3);
        assertEquals(List.of(new Registro(java, seg, 2)), registros.doPeriodo(seg, seg.plusDays(6)));
    }

    @Test
    void inicioEhOPrimeiroDia() {
        registros.somar(java, seg.plusDays(2), 1);
        registros.somar(java, seg, 1);
        assertEquals(Map.of(java, seg), registros.inicioPorCurso());
    }

    @Test
    void excluirCursoApagaRegistros() {
        registros.somar(java, seg, 4);
        assertTrue(cursos.excluir(java));
        assertTrue(registros.doPeriodo(seg, seg).isEmpty());
    }

    @Test
    void registroNuncaFicaNegativo() {
        // Corrigir para menos num dia sem estudo (o erro foi digitado no dia anterior) não gera dia negativo.
        registros.somar(java, seg, -35);
        registros.somar(java, seg.plusDays(1), 3);
        registros.somar(java, seg.plusDays(1), -10);
        assertEquals(List.of(new Registro(java, seg, 0), new Registro(java, seg.plusDays(1), 0)),
                registros.doPeriodo(seg, seg.plusDays(1)));
    }
}
