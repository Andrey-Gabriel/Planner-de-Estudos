package br.com.planner.repositorio;

import br.com.planner.dominio.Curso;
import br.com.planner.dominio.Meta;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
class MetaRepositoryTest {

    static final LocalDate HOJE = LocalDate.of(2026, 12, 8);

    @Autowired JdbcTemplate jdbc;
    @Autowired CursoRepository cursos;
    @Autowired MetaRepository metas;

    long java;

    @BeforeEach
    void preparaCurso() {
        jdbc.update("DELETE FROM rodizio");
        jdbc.update("DELETE FROM meta");
        jdbc.update("DELETE FROM curso");
        java = cursos.salvar(new Curso(null, "Java COMPLETO", "Udemy", "aulas", 400, 0, true)).getId();
    }

    Meta meta(String descricao, LocalDate limite) {
        return metas.salvar(new Meta(null, java, descricao, 150, limite, false));
    }

    // Extrai só as descrições, para comparar listas de um jeito legível.
    List<String> descricoes(List<Meta> lista) {
        return lista.stream().map(Meta::getDescricao).toList();
    }

    @Test
    void salvaComIdEDataLimite() {
        Meta salva = meta("POO", HOJE);
        assertNotNull(salva.getId());
        assertEquals(HOJE, metas.abertasDoCurso(java).get(0).getDataLimite());
    }

    @Test
    void abertasDoCursoVemOrdenadasPorPrazo() {
        meta("depois", HOJE.plusDays(10));
        meta("antes", HOJE.plusDays(2));
        assertEquals(List.of("antes", "depois"), descricoes(metas.abertasDoCurso(java)));
    }

    @Test
    void concluidasNaoAparecemComoAbertas() {
        Meta feita = meta("feita", HOJE);
        meta("aberta", HOJE);

        metas.concluir(feita.getId());

        assertEquals(List.of("aberta"), descricoes(metas.abertasDoCurso(java)));
    }

    @Test
    void abertasAteDataIncluiOProprioDiaEVencidas() {
        meta("vencida", HOJE.minusDays(1));
        meta("no limite", HOJE.plusDays(3));
        meta("longe", HOJE.plusDays(4));

        assertEquals(List.of("vencida", "no limite"), descricoes(metas.abertasAteData(HOJE.plusDays(3))));
    }
}
