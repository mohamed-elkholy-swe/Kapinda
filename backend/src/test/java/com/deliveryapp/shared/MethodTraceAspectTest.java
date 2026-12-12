package com.deliveryapp.shared;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.aop.aspectj.annotation.AspectJProxyFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;

class MethodTraceAspectTest {
  @Test
  void tracesInputsResultsAndFailuresOnlyWhenDebugIsEnabled() {
    AspectJProxyFactory factory = new AspectJProxyFactory(new ExampleService());
    factory.addAspect(new MethodTraceAspect());
    ExampleService service = factory.getProxy();

    Logger logger = (Logger) LoggerFactory.getLogger(MethodTraceAspect.class);
    Level originalLevel = logger.getLevel();
    ListAppender<ILoggingEvent> appender = new ListAppender<>();
    appender.start();
    logger.addAppender(appender);
    try {
      logger.setLevel(Level.INFO);
      assertThat(service.echo("private-token").getBody()).isEqualTo("private-token");
      assertThat(appender.list).isEmpty();

      logger.setLevel(Level.DEBUG);
      assertThat(service.echo("private-token").getBody()).isEqualTo("private-token");
      assertThatThrownBy(() -> service.fail("private-error"))
          .isInstanceOf(IllegalArgumentException.class)
          .hasMessage("private-error");
      assertThat(appender.list)
          .allMatch(event -> event.getLevel() == Level.DEBUG)
          .extracting(ILoggingEvent::getFormattedMessage)
          .hasSize(4)
          .anyMatch(message -> message.contains("ExampleService.echo called with [token=String]"))
          .anyMatch(message -> message.contains("returned HTTP 200 (body=String)"))
          .anyMatch(message -> message.contains("failed with IllegalArgumentException"))
          .noneMatch(message -> message.contains("private-"));
    } finally {
      logger.detachAppender(appender);
      logger.setLevel(originalLevel);
      appender.stop();
    }
  }

  @Service
  static class ExampleService {
    public ResponseEntity<String> echo(String token) {
      return ResponseEntity.ok(token);
    }

    public void fail(String secret) {
      throw new IllegalArgumentException(secret);
    }
  }
}
