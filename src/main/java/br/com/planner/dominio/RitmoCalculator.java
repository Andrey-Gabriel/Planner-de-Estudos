package br.com.planner.dominio;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.Set;

public class RitmoCalculator {
    // diasDeEstudo: todos os dias da semana do curso no rodízio (terça e quinta contam as duas sessões).
    public static int ritmoPorSessao(int feito, int alvo, Set<DayOfWeek> diasDeEstudo, LocalDate hoje, LocalDate limite) {
        int falta = alvo - feito;
        int sessoes = 0;

        if(falta <= 0) {
            return 0;
        }
        for(LocalDate dia = hoje; !dia.isAfter(limite); dia = dia.plusDays(1)) {
            if(diasDeEstudo.contains(dia.getDayOfWeek())) {
                sessoes++;
            }
        }
        if(sessoes == 0) {
            return falta; // prazo vencido: tudo o que falta de uma vez
        }
        return Math.ceilDiv(falta, sessoes); // arredonda para cima: melhor sobrar do que faltar
    }
}
