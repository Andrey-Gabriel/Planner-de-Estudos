package br.com.planner.api;

import br.com.planner.servico.CalendarioDto;
import br.com.planner.servico.HojeDto;
import br.com.planner.servico.HojeService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
public class HojeController {

    private final HojeService hoje;

    public HojeController(HojeService hoje) {
        this.hoje = hoje;
    }

    // GET /api/hoje usa a data de hoje; GET /api/hoje?data=2026-12-08 serve para testar outro dia.
    @GetMapping("/api/hoje")
    public HojeDto hoje(@RequestParam(required = false) LocalDate data) {
        return hoje.hoje(data != null ? data : LocalDate.now());
    }

    // GET /api/calendario?de=2026-11-30&ate=2027-01-03: todos os dias da tela numa chamada só.
    @GetMapping("/api/calendario")
    public CalendarioDto calendario(@RequestParam LocalDate de, @RequestParam LocalDate ate) {
        return hoje.calendario(de, ate);
    }
}
