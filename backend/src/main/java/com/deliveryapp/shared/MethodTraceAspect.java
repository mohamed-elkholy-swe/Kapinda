package com.deliveryapp.shared;

import java.lang.reflect.Parameter;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.aspectj.lang.reflect.MethodSignature;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;

@Aspect
@Component
public class MethodTraceAspect {
  private static final Logger log = LoggerFactory.getLogger(MethodTraceAspect.class);

  @Around("execution(public * com.deliveryapp..*(..)) && "
      + "(@within(org.springframework.web.bind.annotation.RestController) || "
      + "@within(org.springframework.stereotype.Service))")
  public Object trace(ProceedingJoinPoint call) throws Throwable {
    if (!log.isDebugEnabled()) {
      return call.proceed();
    }

    MethodSignature signature = (MethodSignature) call.getSignature();
    String method = signature.getDeclaringType().getSimpleName() + "." + signature.getName();
    Parameter[] parameters = signature.getMethod().getParameters();
    Object[] arguments = call.getArgs();
    List<String> inputs = new ArrayList<>(parameters.length);
    for (int index = 0; index < parameters.length; index++) {
      Parameter parameter = parameters[index];
      inputs.add(parameter.getName() + "="
          + (arguments[index] == null ? "null" : parameter.getType().getSimpleName()));
    }

    long started = System.nanoTime();
    log.debug("{} called with {}", method, inputs);
    try {
      Object result = call.proceed();
      log.debug("{} returned {} in {} ms", method, resultSummary(signature, result), elapsedMillis(started));
      return result;
    } catch (Throwable failure) {
      log.debug("{} failed with {} in {} ms", method, failure.getClass().getSimpleName(), elapsedMillis(started));
      throw failure;
    }
  }

  private static String resultSummary(MethodSignature signature, Object result) {
    if (result instanceof ResponseEntity<?> response) {
      Object body = response.getBody();
      return "HTTP " + response.getStatusCode().value()
          + " (body=" + (body == null ? "empty" : body.getClass().getSimpleName()) + ")";
    }
    if (result == null && signature.getReturnType() != void.class) {
      return "null";
    }
    return signature.getReturnType().getSimpleName();
  }

  private static long elapsedMillis(long started) {
    return TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started);
  }
}
