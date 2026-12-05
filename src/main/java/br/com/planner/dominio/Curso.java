package br.com.planner.dominio;

public class Curso {
    private Long id;
    private String nome;
    private String plataforma;
    private String unidade;
    private int total, progresso;
    private boolean ativo;

    public Curso(Long id, String nome, String plataforma, String unidade, int total, int progresso, boolean ativo) {
        this.id =  id;
        this.nome = nome;
        this.plataforma = plataforma;
        this.unidade = unidade;
        this.total = total;
        this.progresso = progresso;
        this.ativo = ativo;
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getNome() {
        return nome;
    }

    public void setNome(String nome) {
        this.nome = nome;
    }

    public String getPlataforma() {
        return plataforma;
    }

    public void setPlataforma(String plataforma) {
        this.plataforma = plataforma;
    }

    public String getUnidade() {
        return unidade;
    }

    public void setUnidade(String unidade) {
        this.unidade = unidade;
    }

    public int getTotal() {
        return total;
    }
    public int getProgresso() {
        return progresso;
    }

    public boolean isAtivo() {
        return ativo;
    }

    public void setAtivo(boolean ativo) {
        this.ativo = ativo;
    }

    public void atualizarProgresso( int novo){
        if(novo < 0 || novo > total){
            throw new IllegalArgumentException("O progresso deve estar entre 0 e " + total);
        }
        progresso = novo;
    }
}
