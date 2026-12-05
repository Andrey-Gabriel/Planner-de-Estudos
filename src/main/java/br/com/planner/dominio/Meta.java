package br.com.planner.dominio;

import java.time.LocalDate;

public class Meta {
    private Long id, cursoId;
    private String descricao;
    private int valorAlvo;
    private LocalDate dataLimite;
    private boolean concluido;

    public Meta(Long id, Long cursoId, String descricao, int valorAlvo, LocalDate dataLimite, boolean concluido) {
        this.id = id;
        this.cursoId = cursoId;
        this.descricao = descricao;
        this.valorAlvo = valorAlvo;
        this.dataLimite = dataLimite;
        this.concluido = concluido;
    }

    public Long getId() {
        return id;
    }

    public Long getCursoId() {
        return cursoId;
    }

    public String getDescricao() {
        return descricao;
    }

    public int getValorAlvo() {
        return valorAlvo;
    }

    public LocalDate getDataLimite() {
        return dataLimite;
    }

    public boolean isConcluido() {
        return concluido;
    }

    // no próprio dia do prazo ainda dá tempo: só vence depois
    public boolean estaVencida(LocalDate hoje) {
        return !concluido && hoje.isAfter(dataLimite);
    }

    // vence nos próximos `dias` dias, ou já venceu
    public boolean vencePerto(LocalDate hoje, int dias) {
        return !concluido && !dataLimite.isAfter(hoje.plusDays(dias));
    }
}
