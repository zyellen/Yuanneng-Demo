package com.example.energycontrol.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.lang.reflect.Method;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;
import org.springframework.web.context.request.async.AsyncRequestTimeoutException;
import org.springframework.web.method.annotation.ExceptionHandlerMethodResolver;

class GlobalExceptionHandlerTest {

    private final ExceptionHandlerMethodResolver resolver =
            new ExceptionHandlerMethodResolver(GlobalExceptionHandler.class);

    @Test
    void asyncResponseExceptionsResolveToBodylessHandler() {
        assertBodylessHandler(new AsyncRequestNotUsableException("response is no longer usable"));
        assertBodylessHandler(new AsyncRequestTimeoutException());
    }

    @Test
    void unexpectedExceptionsStillResolveToJsonErrorHandler() throws Exception {
        Method method = resolver.resolveMethod(new IllegalStateException("unexpected"));

        assertThat(method).isNotNull();
        assertThat(method.getName()).isEqualTo("handleUnexpected");
        assertThat(method.getReturnType()).isEqualTo(ResponseEntity.class);

        GlobalExceptionHandler handler = new GlobalExceptionHandler();
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/test");
        ResponseEntity<ApiError> response = handler.handleUnexpected(new IllegalStateException(), request);

        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().status()).isEqualTo(500);
        assertThat(response.getBody().path()).isEqualTo("/api/test");
    }

    private void assertBodylessHandler(Exception exception) {
        Method method = resolver.resolveMethod(exception);

        assertThat(method).isNotNull();
        assertThat(method.getName()).isEqualTo("handleUnusableAsyncResponse");
        assertThat(method.getReturnType()).isEqualTo(void.class);
    }
}
