package com.deliveryapp.config;

import jakarta.persistence.*;

@Entity
@Table(name = "home_settings")
public class HomeSettingsEntity {
  @Id private Long id;
  @Column(length = 30000, nullable = false) private String content;
  protected HomeSettingsEntity() {}
  public HomeSettingsEntity(String content) {
    this.id = 1L;
    this.content = content;
  }
  public String getContent() {
    return content;
  }
}
