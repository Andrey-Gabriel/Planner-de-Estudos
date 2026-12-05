package br.com.planner.servico;

import br.com.planner.dominio.Curso;
import br.com.planner.dominio.Meta;
import br.com.planner.repositorio.CursoRepository;
import br.com.planner.repositorio.MetaRepository;
import br.com.planner.repositorio.RegistroRepository;
import br.com.planner.repositorio.RodizioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.time.DayOfWeek;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class HojeServiceTest {

    // 2026-12-08 é terça; 2026-12-12 é sábado.
    static final LocalDate TERCA = LocalDate.of(2026, 12, 8);
    static final LocalDate SABADO = LocalDate.of(2026, 12, 12);

    @Autowired JdbcTemplate jdbc;
    @Autowired CursoRepository cursos;
    @Autowired RodizioRepository rodizio;
    @Autowired MetaRepository metas;
    @Autowired RegistroRepository registros;
    @Autowired HojeService hoje;

    long java;

    @BeforeEach
    void preparaCursoNaTerca() {
        jdbc.update("DELETE FROM rodizio_historico");
        jdbc.update("DELETE FROM rodizio");
        jdbc.update("DELETE FROM registro");
        jdbc.update("DELETE FROM meta");
        jdbc.update("DELETE FROM curso");
        java = cursos.salvar(new Curso(null, "Java COMPLETO", "Udemy", "aulas", 400, 0, true)).getId();
        rodizio.definir(DayOfWeek.TUESDAY, java);
    }

    @Test
    void diaSemCursoRetornaDiaLivre() {
        HojeDto dto = hoje.hoje(SABADO);
        assertTrue(dto.diaLivre());
        assertNull(dto.curso());
        assertNull(dto.meta());
        assertNull(dto.ritmoPorSessao());
    }

    @Test
    void cursoSemMetaAbertaRetornaCursoEMetaNula() {
        HojeDto dto = hoje.hoje(TERCA);
        assertFalse(dto.diaLivre());
        assertEquals("Java COMPLETO", dto.curso().getNome());
        assertNull(dto.meta());
        assertNull(dto.ritmoPorSessao());
    }

    @Test
    void retornaMetaMaisProximaERitmo() {
        metas.salvar(new Meta(null, java, "longe", 20, LocalDate.of(2026, 12, 30), false));
        metas.salvar(new Meta(null, java, "perto", 10, LocalDate.of(2026, 12, 19), false));

        HojeDto dto = hoje.hoje(TERCA);

        assertEquals("perto", dto.meta().getDescricao());
        // Mesmo caso do RitmoCalculatorTest: progresso 0, alvo 10, duas terças até 19/12 → 5.
        assertEquals(5, dto.ritmoPorSessao());
    }

    @Test
    void ritmoDoDiaNaoContaOQueFoiFeitoNele() {
        metas.salvar(new Meta(null, java, "perto", 10, LocalDate.of(2026, 12, 19), false));
        // Na terça estudou 4: progresso 0 → 4. O ritmo da terça continua sendo o do começo do dia (5).
        cursos.atualizarProgresso(java, 4);
        registros.somar(java, TERCA, 4);

        assertEquals(5, hoje.hoje(TERCA).ritmoPorSessao());
    }

    @Test
    void diaPassadoUsaORodizioDaEpoca() {
        long cnh = cursos.salvar(new Curso(null, "CNH", "Detran", "módulos", 10, 0, true)).getId();
        rodizio.definir(DayOfWeek.TUESDAY, java, LocalDate.of(2026, 12, 1));
        rodizio.definir(DayOfWeek.TUESDAY, cnh, LocalDate.of(2026, 12, 10));
        assertEquals("Java COMPLETO", hoje.hoje(TERCA).curso().getNome());
        assertEquals("CNH", hoje.hoje(TERCA.plusWeeks(1)).curso().getNome());
    }

    @Test
    void ritmoContaTodosOsDiasDoCursoNoRodizio() {
        rodizio.definir(DayOfWeek.THURSDAY, java, LocalDate.of(2026, 12, 1));
        metas.salvar(new Meta(null, java, "perto", 10, LocalDate.of(2026, 12, 19), false));
        assertEquals(3, hoje.hoje(TERCA).ritmoPorSessao()); // 4 sessões (terças e quintas), não 2
    }
}
