package com.deliveryapp.order;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;

// Keep the original public summary alongside the translations in the existing text column.
record OrderOptions(String summary, String ar, String en) {
  private static final ObjectMapper JSON = new ObjectMapper();
  private static final String PREFIX = "options:v1:";

  String encode() {
    try {
      return PREFIX + JSON.writeValueAsString(this);
    } catch (JsonProcessingException e) {
      throw new IllegalStateException("Cannot serialize order options", e);
    }
  }

  static OrderOptions decode(String stored) {
    if (stored != null && stored.startsWith(PREFIX)) {
      try {
        return JSON.readValue(stored.substring(PREFIX.length()), OrderOptions.class);
      } catch (JsonProcessingException ignored) {
        // Older plain-text summaries can start with arbitrary option names.
      }
    }
    return new OrderOptions(stored, null, null);
  }
}