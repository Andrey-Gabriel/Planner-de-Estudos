package br.com.planner.servico;

import br.com.planner.dominio.Curso;
import br.com.planner.dominio.Meta;
import br.com.planner.dominio.RitmoCalculator;
import br.com.planner.repositorio.AnotacaoRepository;
import br.com.planner.repositorio.CursoRepository;
import br.com.planner.repositorio.FolgaRepository;
import br.com.planner.repositorio.MetaRepository;
import br.com.planner.repositorio.Registro;
import br.com.planner.repositorio.RegistroRepository;
import br.com.planner.repositorio.RodizioRepository;
import br.com.planner.repositorio.SessaoRepository;
import org.springframework.stereotype.Service;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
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
    private final FolgaRepository folgas;
    private final AnotacaoRepository anotacoes;
    private final SessaoRepository sessoes;

    // O Spring entrega os repositórios prontos pelo construtor.
    public HojeService(RodizioRepository rodizio, CursoRepository cursos, MetaRepository metas,
                       RegistroRepository registros, FolgaRepository folgas, AnotacaoRepository anotacoes,
                       SessaoRepository sessoes) {
        this.rodizio = rodizio;
        this.cursos = cursos;
        this.metas = metas;
        this.registros = registros;
        this.folgas = folgas;
        this.anotacoes = anotacoes;
        this.sessoes = sessoes;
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

    // Limite de dias por pedido: cada dia faz algumas consultas, e um período enorme travaria o servidor.
    static final int MAXIMO_DE_DIAS = 400;

    // O calendário de `de` até `ate` (incluídos), numa resposta só.
    // shortcut: chama hoje() dia a dia (umas 5 consultas por dia); se ficar lento, buscar rodízio e metas uma vez só.
    public CalendarioDto calendario(LocalDate de, LocalDate ate) {
        if (ate.isBefore(de) || ChronoUnit.DAYS.between(de, ate) >= MAXIMO_DE_DIAS) {
            throw new IllegalArgumentException("Período inválido: 'de' deve vir antes de 'ate', com no máximo "
                    + MAXIMO_DE_DIAS + " dias.");
        }
        List<Registro> doPeriodo = registros.doPeriodo(de, ate);
        Set<LocalDate> deFolga = folgas.doPeriodo(de, ate);
        List<AnotacaoRepository.Anotacao> notas = anotacoes.doPeriodo(de, ate);
        List<SessaoRepository.Sessao> tempos = sessoes.doPeriodo(de, ate);
        List<CalendarioDto.Dia> dias = de.datesUntil(ate.plusDays(1)).map(data -> {
            HojeDto dia = hoje(data);
            int feito = dia.curso() == null ? 0 : doPeriodo.stream()
                    .filter(r -> r.cursoId() == dia.curso().getId() && r.data().equals(data))
                    .mapToInt(Registro::quantidade).sum();
            String anotacao = dia.curso() == null ? null : notas.stream()
                    .filter(a -> a.cursoId() == dia.curso().getId() && a.data().equals(data))
                    .map(AnotacaoRepository.Anotacao::texto).findFirst().orElse(null);
            int minutos = dia.curso() == null ? 0 : tempos.stream()
                    .filter(t -> t.cursoId() == dia.curso().getId() && t.data().equals(data))
                    .mapToInt(SessaoRepository.Sessao::minutos).sum();
            return new CalendarioDto.Dia(data, dia, feito, deFolga.contains(data), anotacao, minutos);
        }).toList();
        return new CalendarioDto(dias, registros.inicioPorCurso());
    }
}
