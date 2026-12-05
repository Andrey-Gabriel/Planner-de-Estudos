package br.com.planner.api;

import br.com.planner.dominio.Meta;
import br.com.planner.repositorio.MetaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.NoSuchElementException;

@RestController
@RequestMapping("/api/metas")
public class MetaController {

    private final MetaRepository metas;

    public MetaController(MetaRepository metas) {
        this.metas = metas;
    }

    // A data vem no JSON como texto "AAAA-MM-DD" e vira LocalDate sozinha.
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Meta criar(@RequestBody Meta meta) {
        return metas.salvar(meta);
    }

    @PutMapping("/{id}/concluir")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void concluir(@PathVariable long id) {
        metas.concluir(id);
    }

    // Metas abertas de um curso, da mais próxima para a mais distante (cartões da tela).
    @GetMapping
    public List<Meta> abertasDoCurso(@RequestParam long cursoId) {
        return metas.abertasDoCurso(cursoId);
    }

    // Corrige uma meta. O corpo é igual ao do POST; o id vem do endereço.
    @PutMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void atualizar(@PathVariable long id, @RequestBody Meta dados) {
        Meta comId = new Meta(id, dados.getCursoId(), dados.getDescricao(), dados.getValorAlvo(),
                dados.getDataLimite(), dados.isConcluido());
        if (!metas.atualizar(comId)) {
            throw new NoSuchElementException(); // 404
        }
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void excluir(@PathVariable long id) {
        if (!metas.excluir(id)) {
            throw new NoSuchElementException(); // 404
        }
    }
}
