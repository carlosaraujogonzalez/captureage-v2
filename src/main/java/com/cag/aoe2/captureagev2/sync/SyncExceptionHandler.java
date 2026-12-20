package com.cag.aoe2.captureagev2.sync;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.client.RestClientException;

import java.time.Instant;
import java.util.Map;

@RestControllerAdvice
public class SyncExceptionHandler {

    @ExceptionHandler(RestClientException.class)
    public ResponseEntity handleRestClientError(RestClientException ex) {
        return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                .body(Map.of(
                        "status", "SYNC_ERROR",
                        "message", "No se pudo consultar la fuente externa de partidas",
                        "timestamp", Instant.now()
                ));
    }
}
