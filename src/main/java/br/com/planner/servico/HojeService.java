package br.com.planner.servico;

import br.com.planner.dominio.Curso;
import br.com.planner.dominio.Meta;
import br.com.planner.dominio.RitmoCalculator;
import br.com.planner.repositorio.CursoRepository;
import br.com.planner.repositorio.MetaRepository;
import br.com.planner.repositorio.RodizioRepository;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

// Junta rodízio, curso e metas para responder "o que eu estudo hoje?".
@Service
public class HojeService {

    private final RodizioRepository rodizio;
    private final CursoRepository cursos;
    private final MetaRepository metas;

    // O Spring entrega os repositórios prontos pelo construtor.
    public HojeService(RodizioRepository rodizio, CursoRepository cursos, MetaRepository metas) {
        this.rodizio = rodizio;
        this.cursos = cursos;
        this.metas = metas;
    }

    public HojeDto hoje(LocalDate data) {
        DayOfWeek dia = data.getDayOfWeek();

        Optional<Long> cursoId = rodizio.cursoDoDia(dia);
        if (cursoId.isEmpty()) {
            return new HojeDto(true, null, null, null);
        }

        // A chave estrangeira do rodízio garante que o curso existe.
        Curso curso = cursos.buscarPorId(cursoId.get()).orElseThrow();

        List<Meta> abertas = metas.abertasDoCurso(curso.getId());
        if (abertas.isEmpty()) {
            return new HojeDto(false, curso, null, null);
        }

        // abertasDoCurso já vem ordenada por prazo: a primeira é a mais próxima.
        Meta meta = abertas.get(0);
        int ritmo = RitmoCalculator.ritmoPorSessao(
                curso.getProgresso(), meta.getValorAlvo(), dia, data, meta.getDataLimite());
        return new HojeDto(false, curso, meta, ritmo);
    }
}
