package br.com.planner.repositorio;

import br.com.planner.dominio.Curso;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.time.DayOfWeek;
import java.time.LocalDate;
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
        jdbc.update("DELETE FROM rodizio_historico");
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

    // 2026-12-08 e 2026-12-15 são terças; a troca acontece na quinta 10/12.
    static final LocalDate TERCA_ANTES = LocalDate.of(2026, 12, 8);
    static final LocalDate TROCA = LocalDate.of(2026, 12, 10);
    static final LocalDate TERCA_DEPOIS = LocalDate.of(2026, 12, 15);

    @Test
    void cursoEmUsaORodizioDaEpoca() {
        rodizio.definir(DayOfWeek.TUESDAY, java, LocalDate.of(2026, 12, 1));
        rodizio.definir(DayOfWeek.TUESDAY, cnh, TROCA);
        assertEquals(Optional.of(java), rodizio.cursoEm(TERCA_ANTES));
        assertEquals(Optional.of(cnh), rodizio.cursoEm(TERCA_DEPOIS));
        assertEquals(Optional.of(cnh), rodizio.cursoDoDia(DayOfWeek.TUESDAY)); // o atual
    }

    @Test
    void primeiraTrocaGuardaOValorAntigoComoDesdeSempre() {
        // Java estava na terça antes de existir histórico (direto na tabela, como num banco antigo).
        jdbc.update("INSERT INTO rodizio VALUES (2, ?)", java);
        rodizio.definir(DayOfWeek.TUESDAY, cnh, TROCA);
        assertEquals(Optional.of(java), rodizio.cursoEm(LocalDate.of(2025, 1, 7)));
        assertEquals(Optional.of(cnh), rodizio.cursoEm(TERCA_DEPOIS));
    }

    @Test
    void duasTrocasNoMesmoDiaValeAUltima() {
        rodizio.definir(DayOfWeek.TUESDAY, java, LocalDate.of(2026, 12, 1));
        rodizio.definir(DayOfWeek.TUESDAY, cnh, TROCA);
        rodizio.definir(DayOfWeek.TUESDAY, java, TROCA);
        assertEquals(Optional.of(java), rodizio.cursoEm(TERCA_DEPOIS));
        assertEquals(Optional.of(java), rodizio.cursoEm(TERCA_ANTES));
    }

    @Test
    void limparGuardaODiaLivre() {
        rodizio.definir(DayOfWeek.TUESDAY, java, LocalDate.of(2026, 12, 1));
        rodizio.limpar(DayOfWeek.TUESDAY, TROCA);
        assertEquals(Optional.of(java), rodizio.cursoEm(TERCA_ANTES));
        assertTrue(rodizio.cursoEm(TERCA_DEPOIS).isEmpty());
    }

    @Test
    void diaNuncaTrocadoUsaORodizioAtual() {
        jdbc.update("INSERT INTO rodizio VALUES (2, ?)", java);
        assertEquals(Optional.of(java), rodizio.cursoEm(TERCA_ANTES));
    }

    @Test
    void excluirCursoDeixaDiasDoHistoricoLivres() {
        rodizio.definir(DayOfWeek.TUESDAY, java, LocalDate.of(2026, 12, 1));
        rodizio.definir(DayOfWeek.TUESDAY, cnh, TROCA);
        assertTrue(cursos.excluir(java));
        assertTrue(rodizio.cursoEm(TERCA_ANTES).isEmpty());
        assertEquals(Optional.of(cnh), rodizio.cursoEm(TERCA_DEPOIS));
    }
}
