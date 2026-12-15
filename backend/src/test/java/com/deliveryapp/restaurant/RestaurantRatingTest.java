package com.deliveryapp.restaurant;

import com.deliveryapp.account.*;
import com.deliveryapp.order.OrderRepository;
import com.deliveryapp.order.OrderStatus;
import com.deliveryapp.shared.ApiExceptionHandler;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class RestaurantRatingTest {
  private final RestaurantRatingRepository ratings = mock(RestaurantRatingRepository.class);
  private final RestaurantRepository restaurants = mock(RestaurantRepository.class);
  private final AccountService accounts = mock(AccountService.class);
  private final OrderRepository orders = mock(OrderRepository.class);
  private final RestaurantRatingService service = new RestaurantRatingService(ratings, restaurants, accounts, orders);
  private final AuthenticatedUser user = new AuthenticatedUser("customer", "customer@example.test");
  private final RestaurantEntity restaurant = new RestaurantEntity("r", "Kitchen", "food", "3.9", "30 min", 0, "restaurant");

  private void allowCustomer() {
    when(accounts.requireActive(user)).thenReturn(new AccountEntity("customer", "customer@example.test", AccountRole.CUSTOMER, AccountStatus.ACTIVE));
    when(restaurants.findById("r")).thenReturn(Optional.of(restaurant));
    when(restaurants.findForRating("r")).thenReturn(Optional.of(restaurant));
  }

  @Test void createsRatingAndUpdatesExistingVoteWithoutAddingAnother() {
    allowCustomer();
    when(orders.existsByCustomerUidAndStatusNotAndItems_RestaurantId(user.uid(), OrderStatus.CANCELLED, "r")).thenReturn(true);
    when(ratings.averageForRestaurant("r")).thenReturn(4.5);
    when(ratings.countByRestaurantId("r")).thenReturn(2L);
    assertNull(service.mine(user, "r").myRating());
    assertTrue(service.mine(user, "r").canRate());
    assertEquals(5, service.rate(user, "r", 5).myRating());
    assertEquals("4.5", restaurant.getRating());
    assertEquals(2, restaurant.getRatingCount());
    var rating = org.mockito.ArgumentCaptor.forClass(RestaurantRatingEntity.class);
    verify(ratings).saveAndFlush(rating.capture());
    when(ratings.findByRestaurantIdAndCustomerUid("r", user.uid())).thenReturn(Optional.of(rating.getValue()));
    when(ratings.averageForRestaurant("r")).thenReturn(3.0);
    assertEquals(2, service.rate(user, "r", 2).myRating());
    assertEquals(2, rating.getValue().getStars());
    assertEquals(2, service.mine(user, "r").myRating());
    assertEquals("3.0", restaurant.getRating());
    assertEquals(2, restaurant.getRatingCount());
    verify(ratings, times(2)).saveAndFlush(rating.getValue());
  }

  @Test void savesAndEditsWrittenFeedback() {
    allowCustomer();
    when(orders.existsByCustomerUidAndStatusNotAndItems_RestaurantId(user.uid(), OrderStatus.CANCELLED, "r")).thenReturn(true);
    when(ratings.averageForRestaurant("r")).thenReturn(5.0);
    when(ratings.countByRestaurantId("r")).thenReturn(1L);
    assertEquals("Great food", service.rate(user, "r", 5, " Great food ").feedback());
    var rating = org.mockito.ArgumentCaptor.forClass(RestaurantRatingEntity.class);
    verify(ratings).saveAndFlush(rating.capture());
    when(ratings.findByRestaurantIdAndCustomerUid("r", user.uid())).thenReturn(Optional.of(rating.getValue()));
    assertEquals("Great food", service.mine(user, "r").feedback());
    assertEquals("", service.rate(user, "r", 5, "").feedback());
    assertThrows(IllegalArgumentException.class, () -> service.rate(user, "r", 5, "x".repeat(2001)));
  }

  @Test void blocksRatingRequestsWithoutAnOrderFromTheRequestedRestaurant() throws Exception {
    allowCustomer();
    when(orders.existsByCustomerUidAndStatusNotAndItems_RestaurantId(user.uid(), OrderStatus.CANCELLED, "other")).thenReturn(true);
    var mvc = MockMvcBuilders.standaloneSetup(new RestaurantRatingController(service))
      .setControllerAdvice(new ApiExceptionHandler()).build();

    mvc.perform(get("/api/account/restaurant-ratings/r").requestAttr("authenticatedUser", user))
      .andExpect(status().isOk()).andExpect(jsonPath("$.canRate").value(false));

    var existing = new RestaurantRatingEntity(restaurant, user.uid(), 3);
    when(ratings.findByRestaurantIdAndCustomerUid("r", user.uid())).thenReturn(Optional.of(existing));
    mvc.perform(put("/api/account/restaurant-ratings/r").requestAttr("authenticatedUser", user)
        .contentType("application/json").content("{\"stars\":5}"))
      .andExpect(status().isForbidden());
    assertEquals(3, existing.getStars());
    verify(ratings, never()).saveAndFlush(any());
  }

  @Test void rejectsStaffInactiveRestaurantsAndInvalidScores() {
    for (var role : List.of(AccountRole.ADMIN, AccountRole.SUB_ADMIN, AccountRole.RESTAURANT, AccountRole.DELIVERY)) {
      when(accounts.requireActive(user)).thenReturn(new AccountEntity("staff", "staff@example.test", role, AccountStatus.ACTIVE));
      assertThrows(SecurityException.class, () -> service.rate(user, "r", 5));
      assertThrows(SecurityException.class, () -> service.mine(user, "r"));
    }
    allowCustomer();
    assertThrows(IllegalArgumentException.class, () -> service.rate(user, "r", 0));
    assertThrows(IllegalArgumentException.class, () -> service.rate(user, "r", 6));
    restaurant.setActive(false);
    assertThrows(RestaurantNotFoundException.class, () -> service.rate(user, "r", 5));
    assertThrows(RestaurantNotFoundException.class, () -> service.mine(user, "r"));
    verifyNoInteractions(ratings);
  }

  @Test void publicSummaryUsesCustomerRatingsAndKeepsImportedScoresSeparate() {
    when(restaurants.findById("r")).thenReturn(Optional.of(restaurant));
    var service = new RestaurantService(restaurants, mock(MenuItemRepository.class), mock(RestaurantCategoryService.class));
    assertEquals("New", service.findPublicById("r").rating());
    assertEquals(0, service.findPublicById("r").ratingCount());
    restaurant.updateCustomerRating(4.25, 4);
    assertEquals("4.3", service.findPublicById("r").rating());
    assertEquals(4, service.findPublicById("r").ratingCount());
  }

  @Test void validatesRequiredWholeStarRange() {
    try (var factory = jakarta.validation.Validation.buildDefaultValidatorFactory()) {
      var validator = factory.getValidator();
      assertFalse(validator.validate(new RestaurantRatingService.RatingRequest(null)).isEmpty());
      assertFalse(validator.validate(new RestaurantRatingService.RatingRequest(0)).isEmpty());
      assertFalse(validator.validate(new RestaurantRatingService.RatingRequest(6)).isEmpty());
      for (int stars = 1; stars <= 5; stars++) assertTrue(validator.validate(new RestaurantRatingService.RatingRequest(stars)).isEmpty());
    }
  }
}
