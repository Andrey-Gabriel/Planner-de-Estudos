package br.com.planner.servico;

import br.com.planner.dominio.Curso;
import br.com.planner.dominio.Meta;

// O que a tela "Hoje" precisa mostrar. Um record é uma classe só de dados:
// o Java cria construtor, getters (diaLivre(), curso()...) e equals sozinho.
// ritmoPorSessao é Integer (e não int) para poder ser null quando não há meta.
public record HojeDto(boolean diaLivre, Curso curso, Meta meta, Integer ritmoPorSessao) {
}
