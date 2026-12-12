package com.deliveryapp.config;

import com.deliveryapp.account.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class HomeSettingsTest {
  @Test void announcementAndOffersCanBeConfiguredAndRemoved() throws Exception {
    var repo = mock(HomeSettingsRepository.class);
    var accounts = mock(AccountService.class);
    var mapper = new ObjectMapper();
    var user = new AuthenticatedUser("admin", "admin@example.com");
    var controller = new HomeSettingsController(new HomeSettingsService(repo,mapper,mock(com.deliveryapp.restaurant.RestaurantRepository.class)), accounts, mock(com.deliveryapp.notification.NotificationService.class));
    when(repo.findById(1L)).thenReturn(Optional.empty());
    assertTrue(controller.get().groceriesComingSoon());
    assertFalse(controller.get().announcementEn().isBlank());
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
