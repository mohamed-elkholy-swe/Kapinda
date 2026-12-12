package com.deliveryapp.account;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

@Embeddable
class SavedLocation {
  @Column(nullable = false, length = 80)
  private String label;
  @Column(nullable = false)
  private double latitude;
  @Column(nullable = false)
  private double longitude;
  @Column(nullable = false, length = 255)
  private String address;

  protected SavedLocation() {}

  SavedLocation(String label, double latitude, double longitude, String address) {
    this.label = label;
    this.latitude = latitude;
    this.longitude = longitude;
    this.address = address;
  }

  String label() {
    return label;
  }
  double latitude() {
    return latitude;
  }
  double longitude() {
    return longitude;
  }
  String address() {
    return address;
  }
}
