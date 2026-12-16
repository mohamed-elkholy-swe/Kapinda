package com.deliveryapp.config;

import com.deliveryapp.account.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class HomeSettingsTest {
  @Test void respectsInclusiveDatesAndDisablesOffersAtTheOrderLimit() throws Exception {
    var repo = mock(HomeSettingsRepository.class);
    var usage = mock(HomeOfferUsage.class);
    var mapper = new ObjectMapper().findAndRegisterModules();
    var store = mock(com.deliveryapp.restaurant.RestaurantRepository.class);
    var home = new HomeSettingsService(repo, mapper, store);
    home.setUsage(usage);
    var first = java.time.LocalDate.of(2026, 12, 16);
    var last = first.plusDays(2);
    var offer = new HomeSettingsController.Offer("عرض", "Deal", "", "", "store", "id", false,
        List.of(), 20, first, last, 2);
    var content = mapper.writeValueAsString(HomeSettingsController.DEFAULT.withOffers(List.of(offer)));
    when(repo.findById(1L)).thenReturn(Optional.of(new HomeSettingsEntity(content)));
    when(repo.lockLatestContent()).thenReturn(Optional.of(content));
    when(usage.counts(List.of("id"))).thenReturn(java.util.Map.of("id", 1L));
    assertTrue(home.pricingOffers(first.minusDays(1)).isEmpty());
    assertEquals(List.of(offer), home.pricingOffers(first));
    assertEquals(List.of(offer), home.pricingOffers(last));
    assertTrue(home.pricingOffers(last.plusDays(1)).isEmpty());

    when(usage.record("id", 2)).thenReturn(true, false);
    home.recordOrderUsage(List.of(offer), last);
    assertThrows(org.springframework.web.server.ResponseStatusException.class,
        () -> home.recordOrderUsage(List.of(offer), last));
    when(usage.counts(List.of("id"))).thenReturn(java.util.Map.of("id", 2L));
    assertTrue(home.pricingOffers(last).isEmpty());
  }

  @Test void offerRoutesBindTheAccountAttachedByTheAuthenticationFilter() throws Exception {
    var repo = mock(HomeSettingsRepository.class);
    var accounts = mock(AccountService.class);
    var mapper = new ObjectMapper();
    var controller = new HomeSettingsController(new HomeSettingsService(repo, mapper,
        mock(com.deliveryapp.restaurant.RestaurantRepository.class)), accounts,
        mock(com.deliveryapp.notification.NotificationService.class));
    var mvc = MockMvcBuilders.standaloneSetup(controller).build();
    var user = new AuthenticatedUser("signed-in-user", "");
    var adminPath = "/api/admin/home-offers";
    var restaurantPath = "/api/restaurant-workspace/restaurants/store/offers";
    for (String path : List.of(adminPath, restaurantPath)) {
      mvc.perform(get(path).requestAttr("authenticatedUser", user)).andExpect(status().isOk());
      mvc.perform(put(path).requestAttr("authenticatedUser", user).contentType(MediaType.APPLICATION_JSON)
          .content(mapper.writeValueAsString(new HomeSettingsController.Offers(List.of(), List.of(), null))))
          .andExpect(status().isOk());
    }
    verify(accounts, times(2)).requireRole(user, AccountRole.ADMIN);
    verify(accounts, times(2)).requireRestaurant(user, "store");
  }

  @Test void publishingAndHidingAnOfferUpdatesHomeAndBroadcastsOnlyOnPublish() throws Exception {
    var repo = mock(HomeSettingsRepository.class);
    var accounts = mock(AccountService.class);
    var notices = mock(com.deliveryapp.notification.NotificationService.class);
    var stores = mock(com.deliveryapp.restaurant.RestaurantRepository.class);
    var mapper = new ObjectMapper();
    var controller = new HomeSettingsController(new HomeSettingsService(repo, mapper, stores), accounts, notices);
    var user = new AuthenticatedUser("owner", "");
    when(stores.existsById("store")).thenReturn(true);
    when(repo.save(any(HomeSettingsEntity.class))).thenAnswer(call -> {
      HomeSettingsEntity stored = call.getArgument(0);
      when(repo.findById(1L)).thenReturn(Optional.of(stored));
      return stored;
    });
    var offer = new HomeSettingsController.Offer("عرض", "Deal", "", "", "store", "id", false, List.of(), 20);
    var publish = new HomeSettingsController.Offers(List.of(offer), List.of(), "id");
    controller.saveRestaurantOffers(user, "store", publish);
    assertEquals(List.of(offer), controller.get().offers());
    verify(accounts).requireRestaurant(user, "store");
    verify(notices).broadcast("OFFER", "عرض", "Deal", "", "", "store");
    assertThrows(org.springframework.web.server.ResponseStatusException.class,
        () -> controller.saveRestaurantOffers(user, "store", publish));

    var hidden = new HomeSettingsController.Offer("عرض", "Deal", "", "", "store", "id", true, List.of(), 20);
    controller.saveRestaurantOffers(user, "store", new HomeSettingsController.Offers(List.of(hidden), List.of(offer), null));
    assertTrue(controller.get().offers().isEmpty());
    assertEquals(List.of(hidden), controller.restaurantOffers(user, "store"));
    controller.saveRestaurantOffers(user, "store", new HomeSettingsController.Offers(List.of(), List.of(hidden), null));
    assertTrue(controller.restaurantOffers(user, "store").isEmpty());
    verifyNoMoreInteractions(notices);
  }

  @Test void itemOfferRejectsItemsOutsideTheSelectedStore() {
    var repo = mock(HomeSettingsRepository.class);
    var stores = mock(com.deliveryapp.restaurant.RestaurantRepository.class);
    var store = mock(com.deliveryapp.restaurant.RestaurantEntity.class);
    var notices = mock(com.deliveryapp.notification.NotificationService.class);
    var controller = new HomeSettingsController(new HomeSettingsService(repo, new ObjectMapper(), stores),
        mock(AccountService.class), notices);
    when(stores.findById("store")).thenReturn(Optional.of(store));
    var offer = new HomeSettingsController.Offer("عرض", "Deal", "", "", "store", "id", false, List.of("foreign-item"), 20);
    var request = new HomeSettingsController.Offers(List.of(offer), List.of(), "id");
    assertThrows(IllegalArgumentException.class,
        () -> controller.saveOffers(new AuthenticatedUser("admin", ""), request));
    verify(repo, never()).save(any());
    verifyNoInteractions(notices);
  }

  @Test void announcementAndOffersCanBeConfiguredAndRemoved() throws Exception {
    var repo = mock(HomeSettingsRepository.class);
    var accounts = mock(AccountService.class);
    var mapper = new ObjectMapper();
    var user = new AuthenticatedUser("admin", "admin@example.com");
    var controller = new HomeSettingsController(new HomeSettingsService(repo,mapper,mock(com.deliveryapp.restaurant.RestaurantRepository.class)), accounts, mock(com.deliveryapp.notification.NotificationService.class));
    when(repo.findById(1L)).thenReturn(Optional.empty());
    assertTrue(controller.get().groceriesComingSoon());
    assertFalse(controller.get().showsAnnouncement());
    var offer = new HomeSettingsController.Offer("عرض", "Deal", "وصف", "Description");
    var settings = new HomeSettingsController.Settings("", "", List.of(offer), false, true);
    assertEquals(settings, controller.save(user, settings));
    verify(accounts).requireRole(user, AccountRole.ADMIN);
    var captor = org.mockito.ArgumentCaptor.forClass(HomeSettingsEntity.class);
    verify(repo).save(captor.capture());
    when(repo.findById(1L)).thenReturn(Optional.of(captor.getValue()));
    assertEquals(settings, controller.get());
    assertThrows(IllegalArgumentException.class, () -> controller.save(user,
        new HomeSettingsController.Settings("", "Only English", List.of(), false, false)));
  }
  @Test void displaySettingsRetainOffersAndHiddenAlertText() throws Exception {
    var repo = mock(HomeSettingsRepository.class);
    var mapper = new ObjectMapper();
    var notices = mock(com.deliveryapp.notification.NotificationService.class);
    var controller = new HomeSettingsController(new HomeSettingsService(repo, mapper,
        mock(com.deliveryapp.restaurant.RestaurantRepository.class)), mock(AccountService.class), notices);
    var offer = new HomeSettingsController.Offer("AR", "Deal", "", "");
    var current = new HomeSettingsController.Settings("AR", "Existing alert", List.of(offer), false, true);
    when(repo.findById(1L)).thenReturn(Optional.of(new HomeSettingsEntity(mapper.writeValueAsString(current))));
    var user = new AuthenticatedUser("admin", "");

    var hidden = controller.saveDisplay(user, new HomeSettingsController.Display("AR", "Existing alert", false, true, false, false, false));

    assertEquals(List.of(offer), hidden.offers());
    assertEquals("Existing alert", hidden.announcementEn());
    assertFalse(hidden.showsAnnouncement());
    assertTrue(hidden.restaurantsComingSoon());
    assertEquals(Boolean.FALSE, hidden.ordersEnabled());
    verifyNoInteractions(notices);

    when(repo.findById(1L)).thenReturn(Optional.of(new HomeSettingsEntity(mapper.writeValueAsString(hidden))));
    var republished = controller.saveDisplay(user, new HomeSettingsController.Display("AR", "Existing alert", true, true, false, false));
    assertEquals(Boolean.FALSE, republished.ordersEnabled());
    verify(notices).broadcast(eq("ANNOUNCEMENT"), anyString(), anyString(), eq("AR"), eq("Existing alert"));
  }

  @Test void changedAnnouncementBroadcastsOnceButUnchangedOrRemovedDoesNot() throws Exception {
    var repo=mock(HomeSettingsRepository.class);
    var accounts=mock(AccountService.class);
    var notices=mock(com.deliveryapp.notification.NotificationService.class);
    var mapper=new ObjectMapper();
    var controller=new HomeSettingsController(new HomeSettingsService(repo,mapper,mock(com.deliveryapp.restaurant.RestaurantRepository.class)),accounts,notices);
    var user=new AuthenticatedUser("admin","");
    when(repo.findById(1L)).thenReturn(Optional.empty());
    var changed=new HomeSettingsController.Settings("Alert AR","Alert",List.of(),true,true);
    controller.save(user,changed);
    verify(notices).broadcast(eq("ANNOUNCEMENT"),anyString(),anyString(),eq("Alert AR"),eq("Alert"));
    when(repo.findById(1L)).thenReturn(Optional.of(new HomeSettingsEntity(mapper.writeValueAsString(changed))));
    controller.save(user,changed);
    controller.save(user,new HomeSettingsController.Settings("","",List.of(),true,true));
    verifyNoMoreInteractions(notices);
  }
}
