package br.com.planner.api;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

// MockMvc faz requisições HTTP de mentira para a aplicação, sem abrir porta de rede.
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiTest {

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;

    @BeforeEach
    void limpaTabelas() {
        jdbc.update("DELETE FROM rodizio_historico");
        jdbc.update("DELETE FROM rodizio");
        jdbc.update("DELETE FROM registro");
        jdbc.update("DELETE FROM meta");
        jdbc.update("DELETE FROM curso");
    }

    // Cria um curso pela API e devolve o id que ela gerou.
    long criaCurso() throws Exception {
        mvc.perform(post("/api/cursos").contentType(MediaType.APPLICATION_JSON).content("""
                        {"nome": "Java COMPLETO", "plataforma": "Udemy", "unidade": "aulas",
                         "total": 400, "progresso": 0, "ativo": true}
                        """))
                .andExpect(status().isCreated());
        return jdbc.queryForObject("SELECT id_curso FROM curso", Long.class);
    }

    @Test
    void progressoAcimaDoTotalDevolve400() throws Exception {
        long id = criaCurso();
        mvc.perform(put("/api/cursos/" + id + "/progresso").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"progresso\": 401}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.erro").exists());
    }

    @Test
    void atualizaProgresso() throws Exception {
        long id = criaCurso();
        mvc.perform(put("/api/cursos/" + id + "/progresso").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"progresso\": 120}"))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/cursos"))
                .andExpect(jsonPath("$[0].progresso").value(120));
    }

    @Test
    void cursoInexistenteDevolve404() throws Exception {
        mvc.perform(put("/api/cursos/999999/progresso").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"progresso\": 1}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void diaForaDe1a7Devolve400() throws Exception {
        long id = criaCurso();
        mvc.perform(put("/api/rodizio/8").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cursoId\": " + id + "}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void hojeSemRodizioDevolve200ComDiaLivre() throws Exception {
        mvc.perform(get("/api/hoje").param("data", "2026-12-12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.diaLivre").value(true));
    }

    @Test
    void fluxoCriaCursoDefineRodizioEConsultaHoje() throws Exception {
        long id = criaCurso();

        // 2 = terça
        mvc.perform(put("/api/rodizio/2").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cursoId\": " + id + "}"))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/rodizio"))
                .andExpect(jsonPath("$.2").value(id));

        mvc.perform(post("/api/metas").contentType(MediaType.APPLICATION_JSON).content("""
                        {"cursoId": %d, "descricao": "Terminar POO", "valorAlvo": 10,
                         "dataLimite": "2026-12-19", "concluido": false}
                        """.formatted(id)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").exists());

        mvc.perform(get("/api/hoje").param("data", "2026-12-08"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.diaLivre").value(false))
                .andExpect(jsonPath("$.curso.nome").value("Java COMPLETO"))
                .andExpect(jsonPath("$.meta.descricao").value("Terminar POO"))
                .andExpect(jsonPath("$.meta.dataLimite").value("2026-12-19"))
                .andExpect(jsonPath("$.ritmoPorSessao").value(5));
    }

    @Test
    void concluirMetaTiraElaDoHoje() throws Exception {
        long id = criaCurso();
        mvc.perform(put("/api/rodizio/2").contentType(MediaType.APPLICATION_JSON)
                .content("{\"cursoId\": " + id + "}"));
        mvc.perform(post("/api/metas").contentType(MediaType.APPLICATION_JSON).content("""
                {"cursoId": %d, "descricao": "POO", "valorAlvo": 10, "dataLimite": "2026-12-19", "concluido": false}
                """.formatted(id)));
        long metaId = jdbc.queryForObject("SELECT id_meta FROM meta", Long.class);

        mvc.perform(put("/api/metas/" + metaId + "/concluir"))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/hoje").param("data", "2026-12-08"))
                .andExpect(jsonPath("$.meta").isEmpty());
    }

    @Test
    void avisosListaSoMetasAteTresDias() throws Exception {
        long id = criaCurso();
        for (String[] m : new String[][]{{"perto", "2026-12-11"}, {"longe", "2026-12-12"}}) {
            mvc.perform(post("/api/metas").contentType(MediaType.APPLICATION_JSON).content("""
                    {"cursoId": %d, "descricao": "%s", "valorAlvo": 10, "dataLimite": "%s", "concluido": false}
                    """.formatted(id, m[0], m[1])));
        }
        mvc.perform(get("/api/avisos").param("data", "2026-12-08"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].descricao").value("perto"));
    }

    @Test
    void editaCurso() throws Exception {
        long id = criaCurso();
        mvc.perform(put("/api/cursos/" + id).contentType(MediaType.APPLICATION_JSON).content("""
                        {"nome": "Java 21", "plataforma": "Udemy", "unidade": "aulas",
                         "total": 400, "progresso": 0, "ativo": true}
                        """))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/cursos"))
                .andExpect(jsonPath("$[0].nome").value("Java 21"));
    }

    @Test
    void editarComTotalAbaixoDoProgressoDevolve400() throws Exception {
        long id = criaCurso();
        mvc.perform(put("/api/cursos/" + id + "/progresso").contentType(MediaType.APPLICATION_JSON)
                .content("{\"progresso\": 112}"));
        mvc.perform(put("/api/cursos/" + id).contentType(MediaType.APPLICATION_JSON).content("""
                        {"nome": "Java COMPLETO", "plataforma": "Udemy", "unidade": "aulas",
                         "total": 100, "progresso": 112, "ativo": true}
                        """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.erro").exists());
        mvc.perform(get("/api/cursos"))
                .andExpect(jsonPath("$[0].total").value(400));
    }

    @Test
    void editarCursoInexistenteDevolve404() throws Exception {
        mvc.perform(put("/api/cursos/999999").contentType(MediaType.APPLICATION_JSON).content("""
                        {"nome": "X", "plataforma": "", "unidade": "", "total": 1, "progresso": 0, "ativo": true}
                        """))
                .andExpect(status().isNotFound());
    }

    @Test
    void excluiCursoEDepoisDevolve404() throws Exception {
        long id = criaCurso();
        mvc.perform(delete("/api/cursos/" + id)).andExpect(status().isNoContent());
        mvc.perform(delete("/api/cursos/" + id)).andExpect(status().isNotFound());
    }

    // Cria uma meta pela API e devolve o id.
    long criaMeta(long cursoId, String descricao) throws Exception {
        String json = mvc.perform(post("/api/metas").contentType(MediaType.APPLICATION_JSON).content("""
                        {"cursoId": %d, "descricao": "%s", "valorAlvo": 10, "dataLimite": "2026-12-19", "concluido": false}
                        """.formatted(cursoId, descricao)))
                .andReturn().getResponse().getContentAsString();
        return ((Number) JsonPath.read(json, "$.id")).longValue();
    }

    @Test
    void listaMetasAbertasDoCurso() throws Exception {
        long id = criaCurso();
        long feita = criaMeta(id, "feita");
        criaMeta(id, "aberta");
        mvc.perform(put("/api/metas/" + feita + "/concluir"));

        mvc.perform(get("/api/metas").param("cursoId", String.valueOf(id)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].descricao").value("aberta"));
    }

    @Test
    void editaMeta() throws Exception {
        long id = criaCurso();
        long meta = criaMeta(id, "antiga");
        mvc.perform(put("/api/metas/" + meta).contentType(MediaType.APPLICATION_JSON).content("""
                        {"cursoId": %d, "descricao": "nova", "valorAlvo": 20, "dataLimite": "2026-12-25", "concluido": false}
                        """.formatted(id)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/metas").param("cursoId", String.valueOf(id)))
                .andExpect(jsonPath("$[0].descricao").value("nova"))
                .andExpect(jsonPath("$[0].dataLimite").value("2026-12-25"));
    }

    @Test
    void editarMetaInexistenteDevolve404() throws Exception {
        long id = criaCurso();
        mvc.perform(put("/api/metas/999999").contentType(MediaType.APPLICATION_JSON).content("""
                        {"cursoId": %d, "descricao": "x", "valorAlvo": 1, "dataLimite": "2026-12-25", "concluido": false}
                        """.formatted(id)))
                .andExpect(status().isNotFound());
    }

    @Test
    void excluiMeta() throws Exception {
        long id = criaCurso();
        long meta = criaMeta(id, "apagar");
        mvc.perform(delete("/api/metas/" + meta)).andExpect(status().isNoContent());
        mvc.perform(get("/api/metas").param("cursoId", String.valueOf(id)))
                .andExpect(jsonPath("$.length()").value(0));
        mvc.perform(delete("/api/metas/" + meta)).andExpect(status().isNotFound());
    }

    @Test
    void progressoGravaRegistroDoDia() throws Exception {
        long id = criaCurso();
        mvc.perform(put("/api/cursos/" + id + "/progresso").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"progresso\": 12, \"data\": \"2026-12-08\"}"))
                .andExpect(status().isNoContent());
        mvc.perform(put("/api/cursos/" + id + "/progresso").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"progresso\": 10, \"data\": \"2026-12-08\"}"))
                .andExpect(status().isNoContent());
        poeNoRodizio(2, id); // terça, para o calendário mostrar o feito do curso no dia 08
        mvc.perform(get("/api/calendario?de=2026-12-07&ate=2026-12-13"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dias.length()").value(7))
                .andExpect(jsonPath("$.dias[1].data").value("2026-12-08"))
                .andExpect(jsonPath("$.dias[1].hoje.curso.id").value(id))
                .andExpect(jsonPath("$.dias[1].feito").value(10))
                .andExpect(jsonPath("$.dias[0].feito").value(0))
                .andExpect(jsonPath("$.inicio." + id).value("2026-12-08"));
    }

    @Test
    void progressoInvalidoNaoGravaRegistro() throws Exception {
        long id = criaCurso();
        mvc.perform(put("/api/cursos/" + id + "/progresso").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"progresso\": 401, \"data\": \"2026-12-08\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/calendario?de=2026-12-07&ate=2026-12-13"))
                .andExpect(jsonPath("$.inicio." + id).doesNotExist());
    }

    // Põe o curso num dia do rodízio (1 = segunda ... 7 = domingo).
    void poeNoRodizio(int dia, long cursoId) throws Exception {
        mvc.perform(put("/api/rodizio/" + dia).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"cursoId\": " + cursoId + "}"))
                .andExpect(status().isNoContent());
    }

    @Test
    void calendarioRecusaPeriodoInvalido() throws Exception {
        mvc.perform(get("/api/calendario?de=2026-12-13&ate=2026-12-07"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.erro").exists());
        mvc.perform(get("/api/calendario?de=2026-01-01&ate=2027-12-31"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void excluirCursoComRegistro() throws Exception {
        long id = criaCurso();
        mvc.perform(put("/api/cursos/" + id + "/progresso").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"progresso\": 5}"))
                .andExpect(status().isNoContent());
        mvc.perform(delete("/api/cursos/" + id)).andExpect(status().isNoContent());
    }
}
