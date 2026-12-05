package br.com.planner.api;

import br.com.planner.dominio.Meta;
import br.com.planner.repositorio.MetaRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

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
}
