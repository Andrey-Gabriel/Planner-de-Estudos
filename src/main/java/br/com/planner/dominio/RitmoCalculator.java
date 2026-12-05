package br.com.planner.dominio;

import java.time.DayOfWeek;
import java.time.LocalDate;

public class RitmoCalculator {
    public static int ritmoPorSessao(int feito, int alvo, DayOfWeek diaDeEstudo, LocalDate hoje, LocalDate limite) {
        int falta = alvo - feito;
        int sessoes = 0;

        if(falta <= 0) {
            return 0;
        }
        for(LocalDate dia = hoje; !dia.isAfter(limite); dia = dia.plusDays(1)) {
            if(dia.getDayOfWeek() == diaDeEstudo) {
                sessoes++;
            }
        }
        if(sessoes == 0) {
            return falta; // prazo vencido: tudo o que falta de uma vez
        }
        return Math.ceilDiv(falta, sessoes); // arredonda para cima: melhor sobrar do que faltar
    }
}
