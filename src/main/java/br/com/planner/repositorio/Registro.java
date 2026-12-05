package br.com.planner.repositorio;

import java.time.LocalDate;

// Uma linha da tabela registro: quanto foi estudado de um curso num dia.
public record Registro(long cursoId, LocalDate data, int quantidade) {
}
