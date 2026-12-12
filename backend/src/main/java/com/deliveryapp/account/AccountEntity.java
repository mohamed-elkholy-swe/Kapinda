package com.deliveryapp.account;

import jakarta.persistence.*;
import java.util.HashSet;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

@Entity
@org.hibernate.annotations.DynamicUpdate
@Table(name = "app_users")
public class AccountEntity {
  @ElementCollection
  @CollectionTable(name = "account_saved_locations", joinColumns = @JoinColumn(name = "firebase_uid"))
  @MapKeyColumn(name = "location_id", length = 36, nullable = false)
  private Map<String, SavedLocation> savedLocations = new HashMap<>();

  @Column(name = "default_location_id", length = 36)
  private String defaultLocationId;

  Map<String, SavedLocation> savedLocations() {
    return savedLocations;
  }
  String defaultLocationId() {
    return defaultLocationId;
  }
  void setDefaultLocationId(String id) {
    defaultLocationId = id;
  }

  @ElementCollection
  @CollectionTable(name="account_favorites",joinColumns=@JoinColumn(name="firebase_uid"))
  @Column(name="restaurant_id",length=100)
  private Set<String> favorites = new HashSet<>();
  public Set<String> getFavorites() {
    return favorites;
  }
  @ElementCollection
  @CollectionTable(name="account_order_favorites", joinColumns=@JoinColumn(name="firebase_uid"))
  @Column(name="order_id", length=100, nullable=false)
  private Set<String> orderFavorites = new HashSet<>();
  public Set<String> getOrderFavorites() {
    return orderFavorites;
  }
  @Id
  @Column(name = "firebase_uid")
  private String uid;

  @Column(nullable = false)
  private String email;

  @Column(name = "display_name", length = 100)
  private String displayName;

  @Column(name = "phone_number", length = 20)
  private String phoneNumber;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private AccountRole role;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false)
  private AccountStatus status;

  @ElementCollection(fetch = FetchType.EAGER)
  @CollectionTable(name = "account_restaurant_assignments", joinColumns = @JoinColumn(name = "firebase_uid"))
  @Column(name = "restaurant_id", nullable = false)
  private Set<String> restaurantIds = new HashSet<>();

  protected AccountEntity() {}

  public AccountEntity(String uid, String email, AccountRole role, AccountStatus status) {
    this.uid = uid;
    this.email = email;
    this.role = role;
    this.status = status;
  }

  public String getUid() {
    return uid;
  }
  public String getEmail() {
    return email;
  }
  public String getDisplayName() {
    return displayName;
  }
  public String getPhoneNumber() {
    return phoneNumber;
  }
  public void updateProfile(String displayName, String phoneNumber) {
    this.displayName = displayName;
    this.phoneNumber = phoneNumber;
  }
  public AccountRole getRole() {
    return role;
  }
  public AccountStatus getStatus() {
    return status;
  }
  public void remove() {
    email = "";
    displayName = null;
    phoneNumber = null;
    assignAccess(AccountRole.CUSTOMER, Set.of());
    favorites.clear();
    orderFavorites.clear();
    savedLocations.clear();
    defaultLocationId = null;
    status = AccountStatus.REMOVED;
  }
  public Set<String> getRestaurantIds() {
    return restaurantIds;
  }
  public void assignAccess(AccountRole role, Set<String> restaurantIds) {
    this.role = role;
    this.restaurantIds.clear();
    if (role == AccountRole.RESTAURANT) this.restaurantIds.addAll(restaurantIds);
  }
}
