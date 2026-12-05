package br.com.planner.api;

import br.com.planner.dominio.Curso;
import br.com.planner.repositorio.CursoRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.NoSuchElementException;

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

    // Corrige um curso. O corpo é igual ao do POST; o id vem do endereço.
    @PutMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void atualizar(@PathVariable long id, @RequestBody Curso dados) {
        cursos.buscarPorId(id).orElseThrow(); // 404 se não existe
        // A regra do domínio valida o progresso contra o total novo (fora de 0..total → 400).
        dados.atualizarProgresso(dados.getProgresso());
        dados.setId(id);
        cursos.atualizar(dados);
    }

    // Exclui o curso junto com as metas dele e o lugar no rodízio.
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable long id) {
        if (!cursos.excluir(id)) {
            throw new NoSuchElementException();
        }
    }
}
