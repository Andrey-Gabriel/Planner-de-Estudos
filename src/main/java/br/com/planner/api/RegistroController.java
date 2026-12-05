package br.com.planner.api;

import br.com.planner.repositorio.Registro;
import br.com.planner.repositorio.RegistroRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
public class RegistroController {

    // registros: o que foi estudado no período; inicio: o primeiro dia com registro de cada curso
    // (antes dele não há histórico, então a tela não marca dia perdido).
    record RegistrosDto(List<Registro> registros, Map<Long, LocalDate> inicio) {}

    private final RegistroRepository registros;

    public RegistroController(RegistroRepository registros) {
        this.registros = registros;
    }

    // GET /api/registros?de=2026-12-07&ate=2026-12-13
    @GetMapping("/api/registros")
    public RegistrosDto doPeriodo(@RequestParam LocalDate de, @RequestParam LocalDate ate) {
        return new RegistrosDto(registros.doPeriodo(de, ate), registros.inicioPorCurso());
    }
}
