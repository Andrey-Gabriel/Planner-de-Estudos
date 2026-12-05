package br.com.planner.api;

import br.com.planner.dominio.Curso;
import br.com.planner.repositorio.CursoRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/cursos")
public class CursoController {

    // Corpo do PUT de progresso: {"progresso": 120}
    record ProgressoRequest(int progresso) {}

    private final CursoRepository cursos;

    public CursoController(CursoRepository cursos) {
        this.cursos = cursos;
    }

    @GetMapping
    public List<Curso> listar() {
        return cursos.listar();
    }

    // O JSON do corpo vira um Curso pelo construtor (os nomes dos campos batem com os parâmetros).
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Curso criar(@RequestBody Curso curso) {
        return cursos.salvar(curso);
    }

    @PutMapping("/{id}/progresso")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void atualizarProgresso(@PathVariable long id, @RequestBody ProgressoRequest req) {
        // orElseThrow sem argumento lança NoSuchElementException → 404 no TratadorDeErros.
        Curso curso = cursos.buscarPorId(id).orElseThrow();
        curso.atualizarProgresso(req.progresso()); // a regra do domínio valida (0 a total)
        cursos.atualizarProgresso(id, req.progresso());
    }
}
