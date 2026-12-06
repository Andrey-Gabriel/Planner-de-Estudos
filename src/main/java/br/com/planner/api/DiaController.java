package br.com.planner.api;

import br.com.planner.repositorio.AnotacaoRepository;
import br.com.planner.repositorio.CursoRepository;
import br.com.planner.repositorio.FolgaRepository;
import br.com.planner.repositorio.SessaoRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

// O que se marca num dia: folga, anotação e o tempo da sessão.
@RestController
public class DiaController {

    // Corpo do PUT de anotação: {"cursoId": 3, "data": "2026-12-08", "texto": "parei na aula 112"}
    record AnotacaoRequest(long cursoId, LocalDate data, String texto) {}

    // Corpo do PUT de sessão: {"cursoId": 3, "data": "2026-12-08", "minutos": 45} (soma no dia)
    record SessaoRequest(long cursoId, LocalDate data, int minutos) {}

    static final int TAMANHO_MAXIMO = 255; // o tamanho da coluna texto
    static final int MINUTOS_NO_DIA = 24 * 60;

    private final FolgaRepository folgas;
    private final AnotacaoRepository anotacoes;
    private final CursoRepository cursos;
    private final SessaoRepository sessoes;

    public DiaController(FolgaRepository folgas, AnotacaoRepository anotacoes, CursoRepository cursos,
                         SessaoRepository sessoes) {
        this.folgas = folgas;
        this.anotacoes = anotacoes;
        this.cursos = cursos;
        this.sessoes = sessoes;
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

    // Soma os minutos de uma sessão de estudo ao dia do curso.
    @PutMapping("/api/sessoes")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void somarSessao(@RequestBody SessaoRequest req) {
        if (req.data() == null) {
            throw new IllegalArgumentException("Informe a data da sessão.");
        }
        if (req.minutos() < 1 || req.minutos() > MINUTOS_NO_DIA) {
            throw new IllegalArgumentException("A sessão deve ter entre 1 e " + MINUTOS_NO_DIA + " minutos.");
        }
        cursos.buscarPorId(req.cursoId()).orElseThrow(); // 404 se o curso não existe
        sessoes.somar(req.cursoId(), req.data(), req.minutos());
    }
}
