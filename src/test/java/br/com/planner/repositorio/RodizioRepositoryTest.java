package br.com.planner.repositorio;

import br.com.planner.dominio.Curso;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.time.DayOfWeek;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class RodizioRepositoryTest {

    @Autowired JdbcTemplate jdbc;
    @Autowired CursoRepository cursos;
    @Autowired RodizioRepository rodizio;

    long java, cnh;

    @BeforeEach
    void preparaCursos() {
        jdbc.update("DELETE FROM rodizio");
        jdbc.update("DELETE FROM registro");
        jdbc.update("DELETE FROM meta");
        jdbc.update("DELETE FROM curso");
        java = cursos.salvar(new Curso(null, "Java COMPLETO", "Udemy", "aulas", 400, 0, true)).getId();
        cnh = cursos.salvar(new Curso(null, "CNH", "Detran", "módulos", 10, 0, true)).getId();
    }

    @Test
    void defineEConsultaCursoDoDia() {
        rodizio.definir(DayOfWeek.TUESDAY, java);
        assertEquals(Optional.of(java), rodizio.cursoDoDia(DayOfWeek.TUESDAY));
    }

    @Test
    void diaSemCursoDevolveVazio() {
        assertTrue(rodizio.cursoDoDia(DayOfWeek.SATURDAY).isEmpty());
    }

    @Test
    void segundoCursoNoMesmoDiaSubstituiOPrimeiro() {
        rodizio.definir(DayOfWeek.TUESDAY, java);
        rodizio.definir(DayOfWeek.TUESDAY, cnh);
        assertEquals(Optional.of(cnh), rodizio.cursoDoDia(DayOfWeek.TUESDAY));
    }

    @Test
    void listaORodizioInteiro() {
        rodizio.definir(DayOfWeek.MONDAY, java);
        rodizio.definir(DayOfWeek.WEDNESDAY, cnh);
        assertEquals(Map.of(DayOfWeek.MONDAY, java, DayOfWeek.WEDNESDAY, cnh), rodizio.listar());
    }

    @Test
    void limparTiraOCursoDoDia() {
        rodizio.definir(DayOfWeek.TUESDAY, java);
        rodizio.limpar(DayOfWeek.TUESDAY);
        assertTrue(rodizio.cursoDoDia(DayOfWeek.TUESDAY).isEmpty());
    }
}
