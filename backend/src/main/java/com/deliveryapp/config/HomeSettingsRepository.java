package com.deliveryapp.config;

public interface HomeSettingsRepository extends org.springframework.data.jpa.repository.JpaRepository<HomeSettingsEntity, Long> {
  @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
  @org.springframework.data.jpa.repository.Query("select settings from HomeSettingsEntity settings where settings.id = 1")
  java.util.Optional<HomeSettingsEntity> lockSingleton();

  @org.springframework.data.jpa.repository.Query(value = "SELECT content FROM home_settings WHERE id = 1 FOR UPDATE", nativeQuery = true)
  java.util.Optional<String> lockLatestContent();
}
