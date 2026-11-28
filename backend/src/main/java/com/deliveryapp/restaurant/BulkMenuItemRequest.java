package com.deliveryapp.restaurant;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record BulkMenuItemRequest(@NotEmpty List<@NotNull @Valid SaveMenuItemRequest> items) {}
