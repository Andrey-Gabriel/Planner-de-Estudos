package br.com.planner.api;

import br.com.planner.dominio.Meta;
import br.com.planner.servico.AvisoService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
public class AvisoController {

    private final AvisoService avisos;
    private final int dias;

    // Quantos dias de antecedência: planner.aviso.dias no application.properties (padrão 3).
    public AvisoController(AvisoService avisos, @Value("${planner.aviso.dias:3}") int dias) {
        this.avisos = avisos;
        this.dias = dias;
    }

    // GET /api/avisos usa a data de hoje; ?data=AAAA-MM-DD serve para testar outro dia, como em /api/hoje.
    @GetMapping("/api/avisos")
    public List<Meta> avisos(@RequestParam(required = false) LocalDate data) {
        return avisos.avisos(data != null ? data : LocalDate.now(), dias);
    }
}
