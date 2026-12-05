package br.com.planner.servico;

import br.com.planner.dominio.Curso;
import br.com.planner.dominio.Meta;
import br.com.planner.repositorio.CursoRepository;
import br.com.planner.repositorio.MetaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest
@ActiveProfiles("test")
class AvisoServiceTest {

    static final LocalDate HOJE = LocalDate.of(2026, 12, 8);

    @Autowired JdbcTemplate jdbc;
    @Autowired CursoRepository cursos;
    @Autowired MetaRepository metas;
    @Autowired AvisoService avisos;

    long java;

    @BeforeEach
    void preparaCurso() {
        jdbc.update("DELETE FROM rodizio_historico");
        jdbc.update("DELETE FROM rodizio");
        jdbc.update("DELETE FROM registro");
        jdbc.update("DELETE FROM meta");
        jdbc.update("DELETE FROM curso");
        java = cursos.salvar(new Curso(null, "Java COMPLETO", "Udemy", "aulas", 400, 0, true)).getId();
    }

    Meta meta(String descricao, LocalDate limite) {
        return metas.salvar(new Meta(null, java, descricao, 150, limite, false));
    }

    List<String> descricoes() {
        return avisos.avisos(HOJE, 3).stream().map(Meta::getDescricao).toList();
    }

    @Test
    void listaMetaComPrazoEmTresDias() {
        meta("em 3 dias", HOJE.plusDays(3));
        assertEquals(List.of("em 3 dias"), descricoes());
    }

    @Test
    void naoListaMetaComPrazoEmQuatroDias() {
        meta("em 4 dias", HOJE.plusDays(4));
        assertEquals(List.of(), descricoes());
    }

    @Test
    void listaMetaVencidaPrimeiro() {
        meta("em 1 dia", HOJE.plusDays(1));
        meta("vencida", HOJE.minusDays(2));
        assertEquals(List.of("vencida", "em 1 dia"), descricoes());
    }

    @Test
    void naoListaMetaConcluida() {
        metas.concluir(meta("feita", HOJE.plusDays(1)).getId());
        assertEquals(List.of(), descricoes());
    }
}
