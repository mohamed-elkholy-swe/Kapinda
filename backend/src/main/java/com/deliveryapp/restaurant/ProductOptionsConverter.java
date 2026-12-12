package com.deliveryapp.restaurant;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import java.util.List;
@Converter
public class ProductOptionsConverter implements AttributeConverter<List<ProductOption>, String> {
  private static final ObjectMapper JSON = new ObjectMapper();
  public String convertToDatabaseColumn(List<ProductOption> value) {
    try {
      return JSON.writeValueAsString(value == null ? List.of() : value);
    }
    catch (Exception e) {
      throw new IllegalArgumentException("Invalid product options");
    }
  }
  public List<ProductOption> convertToEntityAttribute(String value) {
    if (value == null || value.isBlank()) return List.of();
    try {
      return JSON.readValue(value, new TypeReference<List<ProductOption>>(){});
    }
    catch (Exception e) {
      throw new IllegalStateException("Could not read product options");
    }
  }
}
