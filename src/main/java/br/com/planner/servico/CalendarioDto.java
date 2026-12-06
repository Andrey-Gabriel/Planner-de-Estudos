package br.com.planner.servico;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

// Vários dias de uma vez para a tela: cada dia com o que o rodízio pede e o que foi feito nele.
// inicio: o primeiro dia com registro de cada curso (antes dele não há histórico, então não há dia perdido).
public record CalendarioDto(List<Dia> dias, Map<Long, LocalDate> inicio) {

    // feito: quanto foi estudado do curso do dia, nesse dia (0 se nada ou se é dia livre).
    // folga: dia marcado como folga planejada. anotacao: a nota da sessão do curso do dia (null se não há).
    // minutos: o tempo de estudo do curso do dia, salvo pelo cronômetro (0 se nenhum).
    public record Dia(LocalDate data, HojeDto hoje, int feito, boolean folga, String anotacao, int minutos) {}
}
