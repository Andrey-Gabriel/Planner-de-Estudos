package br.com.planner.api;

import br.com.planner.repositorio.AnotacaoRepository;
import br.com.planner.repositorio.CursoRepository;
import br.com.planner.repositorio.FolgaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

// O que se marca num dia: folga e anotação da sessão.
@RestController
public class DiaController {

    // Corpo do PUT de anotação: {"cursoId": 3, "data": "2026-12-08", "texto": "parei na aula 112"}
    record AnotacaoRequest(long cursoId, LocalDate data, String texto) {}

    static final int TAMANHO_MAXIMO = 255; // o tamanho da coluna texto

    private final FolgaRepository folgas;
    private final AnotacaoRepository anotacoes;
    private final CursoRepository cursos;

    public DiaController(FolgaRepository folgas, AnotacaoRepository anotacoes, CursoRepository cursos) {
        this.folgas = folgas;
        this.anotacoes = anotacoes;
        this.cursos = cursos;
    }

    // PUT /api/folgas/2026-12-08 marca a folga; DELETE desmarca.
    @PutMapping("/api/folgas/{data}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void marcarFolga(@PathVariable LocalDate data) {
        folgas.marcar(data);
    }

    @DeleteMapping("/api/folgas/{data}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void desmarcarFolga(@PathVariable LocalDate data) {
        folgas.desmarcar(data);
    }

    // Texto vazio apaga a anotação do dia.
    @PutMapping("/api/anotacoes")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void salvarAnotacao(@RequestBody AnotacaoRequest req) {
        if (req.data() == null) {
            throw new IllegalArgumentException("Informe a data da anotação.");
        }
        if (req.texto() != null && req.texto().strip().length() > TAMANHO_MAXIMO) {
            throw new IllegalArgumentException("A anotação pode ter no máximo " + TAMANHO_MAXIMO + " caracteres.");
        }
        cursos.buscarPorId(req.cursoId()).orElseThrow(); // 404 se o curso não existe
        anotacoes.salvar(req.cursoId(), req.data(), req.texto());
    }
}
