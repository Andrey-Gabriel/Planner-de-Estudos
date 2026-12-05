package br.com.planner.api;

import br.com.planner.repositorio.RodizioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.DayOfWeek;
import java.util.Map;
import java.util.TreeMap;

// Na API o dia é o número de 1 (segunda) a 7 (domingo), igual ao banco.
@RestController
@RequestMapping("/api/rodizio")
public class RodizioController {

    // Corpo do PUT: {"cursoId": 3}
    record RodizioRequest(long cursoId) {}

    private final RodizioRepository rodizio;

    public RodizioController(RodizioRepository rodizio) {
        this.rodizio = rodizio;
    }

    // Devolve {"1": idDoCurso, "2": idDoCurso, ...}, só com os dias que têm curso.
    @GetMapping
    public Map<Integer, Long> listar() {
        Map<Integer, Long> porNumero = new TreeMap<>();
        rodizio.listar().forEach((dia, cursoId) -> porNumero.put(dia.getValue(), cursoId));
        return porNumero;
    }

    // DayOfWeek.of lança DateTimeException se o dia não estiver entre 1 e 7 → 400.
    @PutMapping("/{dia}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void definir(@PathVariable int dia, @RequestBody RodizioRequest req) {
        rodizio.definir(DayOfWeek.of(dia), req.cursoId());
    }

    @DeleteMapping("/{dia}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void limpar(@PathVariable int dia) {
        rodizio.limpar(DayOfWeek.of(dia));
    }
}
