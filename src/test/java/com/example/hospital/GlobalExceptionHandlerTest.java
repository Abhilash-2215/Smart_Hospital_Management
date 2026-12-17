package com.example.hospital;

import com.example.hospital.exception.GlobalExceptionHandler;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void handlesStatusDataIntegrityMissingResourceAndInternalErrors() {
        ResponseEntity<Map<String, Object>> notFound = handler.handleStatus(
            new ResponseStatusException(HttpStatus.NOT_FOUND, "Missing"));
        assertEquals(404, notFound.getStatusCode().value());

        ResponseEntity<Map<String, Object>> conflict = handler.handleDataIntegrity(
            new DataIntegrityViolationException("duplicate"));
        assertEquals(409, conflict.getStatusCode().value());

        ResponseEntity<Map<String, Object>> missingStatic = handler.handleOther(
            new NoResourceFoundException(HttpMethod.GET, "/favicon.ico", "favicon.ico"));
        assertEquals(404, missingStatic.getStatusCode().value());

        ResponseEntity<Map<String, Object>> internal = handler.handleOther(
            new RuntimeException("unexpected failure"));
        assertEquals(500, internal.getStatusCode().value());
    }
}
