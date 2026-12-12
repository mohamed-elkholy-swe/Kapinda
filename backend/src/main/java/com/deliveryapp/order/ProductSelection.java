package com.deliveryapp.order;
import jakarta.validation.constraints.*;
import java.util.List;
public record ProductSelection(@NotBlank @Size(max=80) String optionId,
    @Size(max=30) List<@NotBlank @Size(max=80) String> choiceIds, @Size(max=300) String text) {}
