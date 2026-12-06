package br.com.planner.api;

import br.com.planner.servico.BackupService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/backup")
public class BackupController {

    private final BackupService backup;

    public BackupController(BackupService backup) {
        this.backup = backup;
    }

    @GetMapping
    public Map<String, List<Map<String, Object>>> exportar() {
        return backup.exportar();
    }

    // Substitui TODOS os dados pelos do arquivo. A tela pede confirmação antes.
    @PostMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void importar(@RequestBody Map<String, List<Map<String, Object>>> copia) {
        backup.importar(copia);
    }
}
