package com.deliveryapp.restaurant;

import com.deliveryapp.account.AccountEntity;
import com.deliveryapp.account.AccountService;
import com.deliveryapp.order.OrderRepository;
import jakarta.persistence.Tuple;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.SliceImpl;
import org.springframework.data.jpa.repository.Query;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class RestaurantFeedbackTest {
  private final RestaurantRatingRepository ratings = mock(RestaurantRatingRepository.class);
  private final RestaurantRepository restaurants = mock(RestaurantRepository.class);
  private final AccountService accounts = mock(AccountService.class);
  private final RestaurantRatingService service = new RestaurantRatingService(ratings, restaurants, accounts, mock(OrderRepository.class));
  private final RestaurantEntity restaurant = new RestaurantEntity("r", "Kitchen", "food", "New", "30", 0, "restaurant");

  @Test void guestsCanReadFeedbackWithDisplayNamesAndWithoutPrivateCustomerFields() throws Exception {
    when(restaurants.findById("r")).thenReturn(Optional.of(restaurant));
    var rating = mock(RestaurantRatingRepository.FeedbackRow.class);
    when(rating.getStars()).thenReturn(4);
    when(rating.getFeedback()).thenReturn("Great meal");
    when(rating.getCustomerName()).thenReturn("Ahmed Ali");
    var unnamedRating = mock(RestaurantRatingRepository.FeedbackRow.class);
    when(ratings.publicFeedback("r", PageRequest.of(0, 10)))
      .thenReturn(new SliceImpl<>(List.of(rating, unnamedRating), PageRequest.of(0, 10), true));
    MockMvcBuilders.standaloneSetup(new RestaurantFeedbackController(service)).build()
      .perform(get("/api/restaurants/r/feedback"))
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.items[0].stars").value(4))
      .andExpect(jsonPath("$.items[0].feedback").value("Great meal"))
      .andExpect(jsonPath("$.items[0].customerName").value("Ahmed Ali"))
      .andExpect(jsonPath("$.items[1].customerName").doesNotExist())
      .andExpect(jsonPath("$.items[0].customerUid").doesNotExist())
      .andExpect(jsonPath("$.items[0].email").doesNotExist())
      .andExpect(jsonPath("$.items[0].phoneNumber").doesNotExist())
      .andExpect(jsonPath("$.items[0].restaurant").doesNotExist())
      .andExpect(jsonPath("$.hasMore").value(true));
    verifyNoInteractions(accounts);
  }

  @Test void rejectsHiddenRestaurantsAndInvalidPages() {
    when(restaurants.findById("r")).thenReturn(Optional.of(restaurant));
    assertThrows(IllegalArgumentException.class, () -> service.publicFeedback("r", -1));
    restaurant.setActive(false);
    assertThrows(RestaurantNotFoundException.class, () -> service.publicFeedback("r", 0));
    assertThrows(RestaurantNotFoundException.class, () -> service.publicFeedback("missing", 0));
    verifyNoInteractions(ratings);
  }

  @Test void reviewDisplayNameQueryIsValidAgainstTheEntityMappings() throws Exception {
    var configuration = new org.hibernate.cfg.Configuration()
      .addAnnotatedClass(RestaurantEntity.class)
      .addAnnotatedClass(MenuItemEntity.class)
      .addAnnotatedClass(RestaurantRatingEntity.class)
      .addAnnotatedClass(AccountEntity.class)
      .setProperty("hibernate.dialect", "org.hibernate.dialect.PostgreSQLDialect")
      .setProperty("hibernate.boot.allow_jdbc_metadata_access", "false")
      .setProperty("hibernate.hbm2ddl.auto", "none");
    String hql = RestaurantRatingRepository.class.getMethod("publicFeedback", String.class, Pageable.class)
      .getAnnotation(Query.class).value();
    try (var factory = configuration.buildSessionFactory(); var session = factory.openSession()) {
      var query = session.createQuery(hql, Tuple.class).setParameter("id", "r");
      assertEquals("r", query.getParameterValue("id"));
    }
  }
}
