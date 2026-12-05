package br.com.planner.dominio;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class CursoTest {

    Curso java() {
        return new Curso(1L, "Java COMPLETO", "Udemy", "aulas", 400, 112, true);
    }

    @Test
    void atualizaProgressoValido() {
        Curso c = java();
        c.atualizarProgresso(150);
        assertEquals(150, c.getProgresso());
    }

    @Test
    void rejeitaProgressoNegativoOuAcimaDoTotal() {
        Curso c = java();
        assertThrows(IllegalArgumentException.class, () -> c.atualizarProgresso(-1));
        assertThrows(IllegalArgumentException.class, () -> c.atualizarProgresso(401));
        assertEquals(112, c.getProgresso()); // valor inválido não pode mudar nada
    }
}
