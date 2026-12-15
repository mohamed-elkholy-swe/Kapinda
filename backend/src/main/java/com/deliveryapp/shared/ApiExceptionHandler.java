package com.deliveryapp.shared;

import com.deliveryapp.order.CreateOrderRequest;
import com.deliveryapp.order.OrderNotFoundException;
import com.deliveryapp.restaurant.MenuItemNotFoundException;
import com.deliveryapp.restaurant.RestaurantNotFoundException;
import java.time.Instant;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiExceptionHandler {
  @ExceptionHandler(ArithmeticException.class)
  public ResponseEntity<Map<String,Object>> handleAmountOverflow(ArithmeticException exception) {
    return ResponseEntity.badRequest().body(error(HttpStatus.BAD_REQUEST,"Order total is too large / إجمالي الطلب أكبر من الحد المسموح"));
  }
  @ExceptionHandler(org.springframework.web.server.ResponseStatusException.class)
  public ResponseEntity<Map<String,Object>> handleStatus(org.springframework.web.server.ResponseStatusException exception) {
    var status = HttpStatus.valueOf(exception.getStatusCode().value());
    return ResponseEntity.status(status).body(error(status, exception.getReason() == null ? status.getReasonPhrase() : exception.getReason()));
  }
  @ExceptionHandler({
    RestaurantNotFoundException.class,
    MenuItemNotFoundException.class,
    OrderNotFoundException.class
  })
  public ResponseEntity<Map<String, Object>> handleNotFound(RuntimeException exception) {
    return ResponseEntity
      .status(HttpStatus.NOT_FOUND)
      .body(error(HttpStatus.NOT_FOUND, exception.getMessage()));
  }

  @ExceptionHandler(MethodArgumentNotValidException.class)
  public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException exception) {
    var binding = exception.getBindingResult();
    if (binding.getTarget() instanceof com.deliveryapp.restaurant.SaveRestaurantRequest
        || binding.getTarget() instanceof com.deliveryapp.restaurant.SaveMenuItemRequest
        || binding.getTarget() instanceof com.deliveryapp.restaurant.BulkMenuItemRequest) {
      var field = binding.getFieldError();
      if (field != null) {
        var message = "named".equals(field.getField())
          ? "أدخل اسم الصنف بالعربي والإنجليزي / Enter both item names."
          : field.getField() + ": " + field.getDefaultMessage();
        return ResponseEntity.badRequest().body(error(HttpStatus.BAD_REQUEST, message));
      }
    }
    if (binding.getTarget() instanceof CreateOrderRequest) {
      for (var name : new String[]{"customerName", "customerPhone", "destination", "customerAddress"}) {
        var field = binding.getFieldError(name);
        if (field != null) return ResponseEntity.badRequest().body(error(HttpStatus.BAD_REQUEST, field.getDefaultMessage()));
      }
      if (binding.getFieldErrors().stream().anyMatch(field -> field.getField().startsWith("destination."))) {
        return ResponseEntity.badRequest().body(error(HttpStatus.BAD_REQUEST, "اختر نقطة توصيل صحيحة. / Choose a valid delivery pin."));
      }
    }
    return ResponseEntity
      .badRequest()
      .body(error(HttpStatus.BAD_REQUEST, "Invalid request data"));
  }

  @ExceptionHandler(SecurityException.class)
  public ResponseEntity<Map<String, Object>> handleForbidden(SecurityException exception) {
    return ResponseEntity.status(HttpStatus.FORBIDDEN).body(error(HttpStatus.FORBIDDEN, exception.getMessage()));
  }

  @ExceptionHandler(IllegalArgumentException.class)
  public ResponseEntity<Map<String, Object>> handleBadRequest(IllegalArgumentException exception) {
    return ResponseEntity.badRequest().body(error(HttpStatus.BAD_REQUEST, exception.getMessage()));
  }

  private Map<String, Object> error(HttpStatus status, String message) {
    return Map.of(
      "timestamp", Instant.now().toString(),
      "status", status.value(),
      "error", status.getReasonPhrase(),
      "message", message
    );
  }
}
