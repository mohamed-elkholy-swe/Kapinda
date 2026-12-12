package com.deliveryapp.config;

import com.deliveryapp.account.*;
import com.deliveryapp.notification.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class NotificationPublishingTest {
  final HomeSettingsRepository repo=mock(HomeSettingsRepository.class);
  final ObjectMapper mapper=new ObjectMapper();
  final com.deliveryapp.restaurant.RestaurantRepository restaurants=mock(com.deliveryapp.restaurant.RestaurantRepository.class);
  final HomeSettingsService home=new HomeSettingsService(repo,mapper,restaurants);
  final AccountService accounts=mock(AccountService.class);
  final NotificationService notices=mock(NotificationService.class);
  final AdminNotificationController controller=new AdminNotificationController(accounts,notices,home);
  final AuthenticatedUser admin=new AuthenticatedUser("admin","");
  AdminNotificationController.Broadcast request(String type) {
    return new AdminNotificationController.Broadcast(type,"Title AR","Title EN","Message AR","Message EN");
  }
  @Test void offerPublishesAndSendsExactlyOneNotification() throws Exception {
    var existing=new HomeSettingsController.Offer("old AR","old EN","old","old");
    var settings=new HomeSettingsController.Settings("Alert AR","Alert EN",List.of(existing),false,true);
    when(repo.findById(1L)).thenReturn(Optional.of(new HomeSettingsEntity(mapper.writeValueAsString(settings))));
    when(notices.broadcast("OFFER","Title AR","Title EN","Message AR","Message EN")).thenReturn(3);
    var result=controller.send(admin,request("OFFER"));
    assertEquals(3,result.recipients());
    assertEquals(List.of(new HomeSettingsController.Offer("Title AR","Title EN","Message AR","Message EN"),existing),result.homeSettings().offers());
    assertEquals("Alert EN",result.homeSettings().announcementEn());
    assertFalse(result.homeSettings().groceriesComingSoon());
    verify(repo).save(any());
    verify(notices).broadcast("OFFER","Title AR","Title EN","Message AR","Message EN");
    verifyNoMoreInteractions(notices);
  }
  @Test void alertReplacesOnlyBannerAndSendsExactlyOneNotification() throws Exception {
    var existing=new HomeSettingsController.Offer("old AR","old EN","old","old");
    when(repo.findById(1L)).thenReturn(Optional.of(new HomeSettingsEntity(mapper.writeValueAsString(new HomeSettingsController.Settings("old","old",List.of(existing),true,false)))));
    var result=controller.send(admin,request("ALERT"));
    assertEquals("Message AR",result.homeSettings().announcementAr());
    assertEquals("Message EN",result.homeSettings().announcementEn());
    assertEquals(List.of(existing),result.homeSettings().offers());
    assertFalse(result.homeSettings().pharmacyComingSoon());
    verify(repo).save(any());
    verify(notices).broadcast("ANNOUNCEMENT","Title AR","Title EN","Message AR","Message EN");
    verifyNoMoreInteractions(notices);
  }
  @Test void generalDoesNotModifyHome() throws Exception {
    assertNull(controller.send(admin,request("GENERAL")).homeSettings());
    verifyNoInteractions(repo);
    verify(notices).broadcast("GENERAL","Title AR","Title EN","Message AR","Message EN");
  }
  @Test void fullOffersRejectWithoutSendingOrRemovingExistingOffers() throws Exception {
    var offers=new ArrayList<HomeSettingsController.Offer>();
    for(int i=0;i<6;i++)offers.add(new HomeSettingsController.Offer("ar"+i,"en"+i,"",""));
    when(repo.findById(1L)).thenReturn(Optional.of(new HomeSettingsEntity(mapper.writeValueAsString(new HomeSettingsController.Settings("","",offers,true,true)))));
    assertThrows(IllegalArgumentException.class,()->controller.send(admin,request("OFFER")));
    verify(repo,never()).save(any());
    verifyNoInteractions(notices);
  }
  @Test void oversizedAlertRejectsBeforeSending() {
    assertThrows(IllegalArgumentException.class,()->controller.send(admin,new AdminNotificationController.Broadcast("ALERT","AR","EN","x".repeat(301),"EN")));
    verify(repo,never()).save(any());
    verifyNoInteractions(notices);
  }
  @Test void linkedOfferPersistsRestaurantAndGenericOfferHasNoRestaurant() throws Exception {
    when(restaurants.existsById("restaurant-1")).thenReturn(true);
    var linked=controller.send(admin,new AdminNotificationController.Broadcast("OFFER","AR","EN","AR body","EN body","restaurant-1"));
    assertEquals("restaurant-1",linked.homeSettings().offers().get(0).restaurantId());
    var generic=controller.send(admin,new AdminNotificationController.Broadcast("OFFER","AR","EN","AR body","EN body",""));
    assertNull(generic.homeSettings().offers().get(0).restaurantId());
    verify(notices,times(2)).broadcast("OFFER","AR","EN","AR body","EN body");
  }
  @Test void unknownRestaurantRejectedBeforeNotification() {
    assertThrows(IllegalArgumentException.class,()->controller.send(admin,new AdminNotificationController.Broadcast("OFFER","AR","EN","AR body","EN body","missing")));
    verify(repo,never()).save(any());
    verifyNoInteractions(notices);
  }
  @Test void olderOffersDeserializeAsGeneric() throws Exception {
    var old=mapper.readValue("{\"titleAr\":\"AR\",\"titleEn\":\"EN\",\"descriptionAr\":\"\",\"descriptionEn\":\"\"}",HomeSettingsController.Offer.class);
    assertNull(old.restaurantId());
  }
}
