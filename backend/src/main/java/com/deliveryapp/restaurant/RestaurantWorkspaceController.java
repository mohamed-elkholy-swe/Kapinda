package com.deliveryapp.restaurant;

import com.deliveryapp.account.*;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/restaurant-workspace/restaurants")
public class RestaurantWorkspaceController {
  private final AccountService accounts;
  private final RestaurantService restaurants;
  public RestaurantWorkspaceController(AccountService accounts, RestaurantService restaurants) {
    this.accounts = accounts;
    this.restaurants = restaurants;
  }
  @PutMapping("/{restaurantId}/active")
  public Restaurant setActive(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String restaurantId, @Valid @RequestBody SetActiveRequest request) {
    accounts.requireRestaurant(authenticatedUser, restaurantId);
    return restaurants.setActive(restaurantId, request.active());
  }

  @PutMapping("/{restaurantId}/menu/{itemId}/active")
  public MenuItem setMenuItemActive(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String restaurantId, @PathVariable String itemId, @Valid @RequestBody SetActiveRequest request) {
    accounts.requireRestaurant(authenticatedUser, restaurantId);
    return restaurants.setMenuItemActive(restaurantId, itemId, request.active());
  }

  @PostMapping("/{restaurantId}/menu-categories")
  public Restaurant addCategory(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String restaurantId, @Valid @RequestBody SaveMenuCategoryRequest request) {
    accounts.requireRestaurant(authenticatedUser, restaurantId);
    return restaurants.addMenuCategory(restaurantId, request.nameAr(), request.nameEn());
  }

  @DeleteMapping("/{restaurantId}/menu-categories")
  public Restaurant deleteCategory(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String restaurantId, @RequestParam String name) {
    accounts.requireRestaurant(authenticatedUser, restaurantId);
    return restaurants.deleteMenuCategory(restaurantId, name);
  }

  @GetMapping
  public List<Restaurant> list(@RequestAttribute AuthenticatedUser authenticatedUser) {
    var account = accounts.requireRole(authenticatedUser, AccountRole.RESTAURANT);
    var all = restaurants.findAll(null, null);
    return account.getRole().isAdministrator() ? all : all.stream().filter(r -> account.getRestaurantIds().contains(r.id())).toList();
  }
  @PutMapping("/{id}")
  public Restaurant update(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String id, @Valid @RequestBody SaveRestaurantRequest request) {
    accounts.requireRestaurant(authenticatedUser, id);
    if (request.priority() != null) accounts.requireRole(authenticatedUser, AccountRole.ADMIN);
    return restaurants.update(id, request);
  }
  @PostMapping("/{id}/menu")
  public MenuItem addItem(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String id, @Valid @RequestBody SaveMenuItemRequest request) {
    accounts.requireRestaurant(authenticatedUser, id);
    request.validateEditorFields();
    return restaurants.addMenuItem(id, request);
  }

  @PostMapping("/{id}/menu/bulk")
  @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
  public java.util.List<MenuItem> addItems(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String id, @Valid @RequestBody BulkMenuItemRequest request) {
    accounts.requireRestaurant(authenticatedUser, id);
    return restaurants.addMenuItems(id, request.items());
  }
  @PutMapping("/{id}/menu/{itemId}")
  public MenuItem updateItem(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String id, @PathVariable String itemId, @Valid @RequestBody SaveMenuItemRequest request) {
    accounts.requireRestaurant(authenticatedUser, id);
    request.validateEditorFields();
    return restaurants.updateMenuItem(id, itemId, request);
  }
  @PutMapping("/{id}/menu/{itemId}/offer")
  public MenuItem updateMenuOffer(@RequestAttribute AuthenticatedUser authenticatedUser,
      @PathVariable String id, @PathVariable String itemId,
      @Valid @RequestBody RestaurantService.MenuOfferUpdate request) {
    accounts.requireRestaurant(authenticatedUser, id);
    return restaurants.updateMenuOffer(id, itemId, request);
  }

  @DeleteMapping("/{id}/menu/{itemId}")
  @ResponseStatus(org.springframework.http.HttpStatus.NO_CONTENT)
  public void deleteItem(@RequestAttribute AuthenticatedUser authenticatedUser, @PathVariable String id, @PathVariable String itemId) {
    accounts.requireRestaurant(authenticatedUser, id);
    restaurants.deleteMenuItem(id, itemId);
  }
}
