package br.com.planner.dominio;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class MetaTest {

    static final LocalDate HOJE = LocalDate.of(2026, 12, 8);

    Meta metaAte(LocalDate limite, boolean concluida) {
        return new Meta(1L, 1L, "Terminar a seção de POO", 150, limite, concluida);
    }

    @Test
    void estaVencidaSoDepoisDoPrazo() {
        assertTrue(metaAte(HOJE.minusDays(1), false).estaVencida(HOJE));
        assertFalse(metaAte(HOJE, false).estaVencida(HOJE)); // no próprio dia ainda dá tempo
    }

    @Test
    void vencePertoIncluiVencidas() {
        assertTrue(metaAte(HOJE.plusDays(3), false).vencePerto(HOJE, 3));
        assertFalse(metaAte(HOJE.plusDays(4), false).vencePerto(HOJE, 3));
        assertTrue(metaAte(HOJE.minusDays(5), false).vencePerto(HOJE, 3));
    }

    @Test
    void concluidaNuncaVencePerto() {
        assertFalse(metaAte(HOJE.plusDays(1), true).vencePerto(HOJE, 3));
    }
}
