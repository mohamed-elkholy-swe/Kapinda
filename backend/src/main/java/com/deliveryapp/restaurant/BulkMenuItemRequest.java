package com.deliveryapp.restaurant;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.hibernate.validator.constraints.URL;

public record BulkMenuItemRequest(@NotEmpty List<@NotNull @Valid Item> items) {
  public record Item(
    @NotBlank @Size(max = 255) @Pattern(regexp = ".*\\p{IsArabic}.*") String nameAr,
    @NotBlank @Size(max = 255) @Pattern(regexp = ".*[A-Za-z].*") String nameEn,
    @NotNull @Min(1) Integer price,
    @NotBlank @Size(max = 100) String category,
    @Size(max = 2000) @URL(protocol = "https") String photoUrl
  ) {
    public Item {
      photoUrl = photoUrl == null || photoUrl.isBlank() ? null : photoUrl.strip();
    }
  }
}
