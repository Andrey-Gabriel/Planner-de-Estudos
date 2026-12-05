package br.com.planner.dominio;

import org.junit.jupiter.api.Test;

import java.time.DayOfWeek;
import java.util.Set;
import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;

// Testes puros: sem Spring e sem banco, só a regra.
class RitmoCalculatorTest {

    // 2026-12-08 é terça. Até 2026-12-19 caem duas terças: dias 8 e 15.
    static final LocalDate HOJE = LocalDate.of(2026, 12, 8);
    static final LocalDate LIMITE = LocalDate.of(2026, 12, 19);

    @Test
    void duasTercasAteSabado() {
        assertEquals(5, RitmoCalculator.ritmoPorSessao(0, 10, Set.of(DayOfWeek.TUESDAY), HOJE, LIMITE));
    }

    @Test
    void arredondaParaCima() {
        // 11 / 2 = 5,5 → 6 (é melhor sobrar folga do que faltar)
        assertEquals(6, RitmoCalculator.ritmoPorSessao(0, 11, Set.of(DayOfWeek.TUESDAY), HOJE, LIMITE));
    }

    @Test
    void metaJaCumprida() {
        assertEquals(0, RitmoCalculator.ritmoPorSessao(10, 10, Set.of(DayOfWeek.TUESDAY), HOJE, LIMITE));
    }

    @Test
    void prazoVencidoDevolveTudoQueFalta() {
        LocalDate ontem = HOJE.minusDays(1);
        assertEquals(7, RitmoCalculator.ritmoPorSessao(3, 10, Set.of(DayOfWeek.TUESDAY), HOJE, ontem));
    }

    @Test
    void cursoEmDoisDiasDivideEntreTodasAsSessoes() {
        // Terça e quinta de 08/12 a 19/12: 08, 10, 15 e 17 → 4 sessões; 10 / 4 = 2,5 → 3.
        assertEquals(3, RitmoCalculator.ritmoPorSessao(0, 10, Set.of(DayOfWeek.TUESDAY, DayOfWeek.THURSDAY), HOJE, LIMITE));
    }
}
