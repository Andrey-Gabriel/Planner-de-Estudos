package br.com.planner.servico;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

// Cópia de segurança: todas as tabelas num JSON, e a volta (que substitui tudo).
@Service
public class BackupService {

    // Tabelas e colunas, na ordem de inserção (quem é apontado vem antes de quem aponta).
    // Os nomes ficam fixos aqui: do JSON só saem valores, nunca nomes de tabela ou coluna.
    static final Map<String, List<String>> TABELAS = new LinkedHashMap<>();
    static {
        TABELAS.put("curso", List.of("id_curso", "nome", "plataforma", "unidade", "total", "progresso", "ativo"));
        TABELAS.put("meta", List.of("id_meta", "curso_id", "descricao", "valor_alvo", "data_limite", "concluida"));
        TABELAS.put("rodizio", List.of("dia_semana", "curso_id"));
        TABELAS.put("rodizio_historico", List.of("dia_semana", "desde", "curso_id"));
        TABELAS.put("registro", List.of("curso_id", "data", "quantidade"));
        TABELAS.put("folga", List.of("data"));
        TABELAS.put("anotacao", List.of("curso_id", "data", "texto"));
        TABELAS.put("sessao", List.of("curso_id", "data", "minutos"));
    }

    private final JdbcTemplate jdbc;

    public BackupService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // { "curso": [ {"id_curso": 1, "nome": "...", ...}, ... ], "meta": [...], ... }
    public Map<String, List<Map<String, Object>>> exportar() {
        Map<String, List<Map<String, Object>>> copia = new LinkedHashMap<>();
        TABELAS.forEach((tabela, colunas) -> {
            List<Map<String, Object>> linhas = jdbc.queryForList(
                    "SELECT " + String.join(", ", colunas) + " FROM " + tabela);
            // java.sql.Date viraria número no JSON; como texto "AAAA-MM-DD" a volta é direta.
            linhas.forEach(linha -> linha.replaceAll((coluna, valor) ->
                    valor instanceof java.sql.Date data ? data.toString() : valor));
            copia.put(tabela, linhas);
        });
        return copia;
    }

    // Apaga tudo e insere a cópia. @Transactional: se uma linha falhar (chave, CHECK), nada muda.
    @Transactional
    public void importar(Map<String, List<Map<String, Object>>> copia) {
        if (copia == null || !copia.keySet().containsAll(List.of("curso", "meta"))) {
            throw new IllegalArgumentException("Arquivo de backup inválido: faltam as tabelas de cursos e metas.");
        }
        List<String> ordem = new ArrayList<>(TABELAS.keySet());
        for (int i = ordem.size() - 1; i >= 0; i--) {
            jdbc.update("DELETE FROM " + ordem.get(i));
        }
        TABELAS.forEach((tabela, colunas) -> {
            String sql = "INSERT INTO " + tabela + " (" + String.join(", ", colunas) + ") VALUES ("
                    + String.join(", ", colunas.stream().map(c -> "?").toList()) + ")";
            for (Map<String, Object> linha : copia.getOrDefault(tabela, List.of())) {
                jdbc.update(sql, colunas.stream().map(linha::get).toArray());
            }
        });
    }
}
