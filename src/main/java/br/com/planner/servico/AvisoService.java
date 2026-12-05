package br.com.planner.servico;

import br.com.planner.dominio.Meta;
import br.com.planner.repositorio.MetaRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.List;

// Metas que pedem atenção: abertas e com prazo até `dias` dias à frente, incluindo as já vencidas.
@Service
public class AvisoService {

    private final MetaRepository metas;

    public AvisoService(MetaRepository metas) {
        this.metas = metas;
    }

    // O SQL de abertasAteData já filtra as concluídas e ordena por prazo (vencidas primeiro).
    public List<Meta> avisos(LocalDate hoje, int dias) {
        return metas.abertasAteData(hoje.plusDays(dias));
    }
}
