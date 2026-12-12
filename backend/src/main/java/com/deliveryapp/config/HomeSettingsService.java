package com.deliveryapp.config;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.ArrayList;
import org.springframework.stereotype.Service;

@Service
public class HomeSettingsService {
  private final HomeSettingsRepository repository;
  private final ObjectMapper mapper;
  private final com.deliveryapp.restaurant.RestaurantRepository restaurants;
  public HomeSettingsService(HomeSettingsRepository repository,ObjectMapper mapper,com.deliveryapp.restaurant.RestaurantRepository restaurants) {
    this.repository=repository;
    this.mapper=mapper;
    this.restaurants=restaurants;
  }
  public HomeSettingsController.Settings get() throws JsonProcessingException {
    var saved=repository.findById(1L);
    return saved.isPresent()?mapper.readValue(saved.get().getContent(),HomeSettingsController.Settings.class):HomeSettingsController.DEFAULT;
  }
  public void save(HomeSettingsController.Settings settings) throws JsonProcessingException {
    for(var offer:settings.offers()) if(offer.restaurantId()!=null && !restaurants.existsById(offer.restaurantId())) throw new IllegalArgumentException("Offer restaurant not found");
    repository.save(new HomeSettingsEntity(mapper.writeValueAsString(settings)));
  }
  // Called in the same transaction as the notification broadcast.
  public HomeSettingsController.Settings publish(String kind,String titleAr,String titleEn,String messageAr,String messageEn,String restaurantId) throws JsonProcessingException {
    var current=get();
    var next=current;
    if ("OFFER".equals(kind)) {
      if(titleAr.length()>100 || titleEn.length()>100 || messageAr.length()>250 || messageEn.length()>250)
        throw new IllegalArgumentException("Offers require titles up to 100 and messages up to 250 characters");
      var offers=new ArrayList<>(current.offers());
      var offer=new HomeSettingsController.Offer(titleAr,titleEn,messageAr,messageEn,restaurantId);
      if(!offers.contains(offer)) {
        if(offers.size()>=6) throw new IllegalArgumentException("Remove an existing offer before publishing another (maximum 6)");
        offers.add(0,offer);
      }
      next=new HomeSettingsController.Settings(current.announcementAr(),current.announcementEn(),offers,current.groceriesComingSoon(),current.pharmacyComingSoon());
    } else if ("ALERT".equals(kind)) {
      if(messageAr.length()>300 || messageEn.length()>300)
        throw new IllegalArgumentException("Alert messages must be at most 300 characters");
      next=new HomeSettingsController.Settings(messageAr,messageEn,current.offers(),current.groceriesComingSoon(),current.pharmacyComingSoon());
    }
    if(!next.equals(current)) save(next);
    return next;
  }
}
