package br.com.planner.api;

import br.com.planner.dominio.Curso;
import br.com.planner.repositorio.CursoRepository;
import br.com.planner.repositorio.RegistroRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/cursos")
public class CursoController {

    // Corpo do PUT de progresso: {"progresso": 120, "data": "2026-12-08"}. Sem data, vale hoje.
    record ProgressoRequest(int progresso, LocalDate data) {}

    private final CursoRepository cursos;
    private final RegistroRepository registros;

    public CursoController(CursoRepository cursos, RegistroRepository registros) {
        this.cursos = cursos;
        this.registros = registros;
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

    // Salva o progresso e soma a diferença no registro do dia (corrigir para menos subtrai).
    // @Transactional: o curso e o registro mudam juntos, ou nenhum dos dois.
    @PutMapping("/{id}/progresso")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void atualizarProgresso(@PathVariable long id, @RequestBody ProgressoRequest req) {
        // orElseThrow sem argumento lança NoSuchElementException → 404 no TratadorDeErros.
        Curso curso = cursos.buscarPorId(id).orElseThrow();
        int antes = curso.getProgresso();
        curso.atualizarProgresso(req.progresso()); // a regra do domínio valida (0 a total)
        cursos.atualizarProgresso(id, req.progresso());
        int diferenca = req.progresso() - antes;
        if (diferenca != 0) {
            registros.somar(id, req.data() != null ? req.data() : LocalDate.now(), diferenca);
        }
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
