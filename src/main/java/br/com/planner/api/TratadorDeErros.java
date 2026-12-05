package br.com.planner.api;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.time.DateTimeException;
import java.util.Map;
import java.util.NoSuchElementException;

// Transforma exceções em respostas HTTP com {"erro": "..."}, em vez de um 500 genérico.
@RestControllerAdvice
public class TratadorDeErros {

    // Regra do domínio violada (ex.: progresso acima do total) ou dia fora de 1 a 7.
    @ExceptionHandler({IllegalArgumentException.class, DateTimeException.class})
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> dadoInvalido(RuntimeException e) {
        return Map.of("erro", e.getMessage());
    }

    // O banco recusou (CHECK ou chave estrangeira), ex.: curso novo com progresso > total, ou cursoId inexistente.
    @ExceptionHandler(DataIntegrityViolationException.class)
    @ResponseStatus(HttpStatus.BAD_REQUEST)
    public Map<String, String> bancoRecusou(DataIntegrityViolationException e) {
        return Map.of("erro", "Dados inválidos para o banco (verifique progresso, total e ids).");
    }

    @ExceptionHandler(NoSuchElementException.class)
    @ResponseStatus(HttpStatus.NOT_FOUND)
    public Map<String, String> naoEncontrado(NoSuchElementException e) {
        return Map.of("erro", "Não encontrado.");
    }
}
