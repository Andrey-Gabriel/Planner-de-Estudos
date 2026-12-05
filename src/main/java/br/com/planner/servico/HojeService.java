package br.com.planner.servico;

import br.com.planner.dominio.Curso;
import br.com.planner.dominio.Meta;
import br.com.planner.dominio.RitmoCalculator;
import br.com.planner.repositorio.CursoRepository;
import br.com.planner.repositorio.MetaRepository;
import br.com.planner.repositorio.RegistroRepository;
import br.com.planner.repositorio.RodizioRepository;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

// Junta rodízio, curso e metas para responder "o que eu estudo hoje?".
@Service
public class HojeService {

    private final RodizioRepository rodizio;
    private final CursoRepository cursos;
    private final MetaRepository metas;
    private final RegistroRepository registros;

    // O Spring entrega os repositórios prontos pelo construtor.
    public HojeService(RodizioRepository rodizio, CursoRepository cursos, MetaRepository metas,
                       RegistroRepository registros) {
        this.rodizio = rodizio;
        this.cursos = cursos;
        this.metas = metas;
        this.registros = registros;
    }

    public HojeDto hoje(LocalDate data) {
        DayOfWeek dia = data.getDayOfWeek();

        Optional<Long> cursoId = rodizio.cursoEm(data); // o rodízio que valia nesta data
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
        // O ritmo é o do começo do dia: o que já foi estudado nele não diminui a conta do próprio dia.
        int feitoAntes = Math.max(0, curso.getProgresso() - registros.doDia(curso.getId(), data)); // ✎ pode baixar o progresso
        // As sessões são todos os dias do curso no rodízio atual, mais o próprio dia
        // (que pode ser de um rodízio antigo, numa data passada).
        Set<DayOfWeek> dias = EnumSet.of(dia);
        rodizio.listar().forEach((d, c) -> { if (c.equals(curso.getId())) dias.add(d); });
        int ritmo = RitmoCalculator.ritmoPorSessao(
                feitoAntes, meta.getValorAlvo(), dias, data, meta.getDataLimite());
        return new HojeDto(false, curso, meta, ritmo);
    }
}
