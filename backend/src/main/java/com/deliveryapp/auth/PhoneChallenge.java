package com.deliveryapp.auth;
import jakarta.persistence.*;
import java.time.Instant;
@Entity @Table(name="whatsapp_login_challenges", indexes={
  @Index(columnList="phone_hash,created_at"), @Index(columnList="created_at")})
public class PhoneChallenge {
  static final int VALIDITY_SECONDS = 600;
  @Id String id;
  @Column(name="phone_hash",nullable=false,length=64) String phoneHash;
  @Column(name="created_at",nullable=false) Instant createdAt;
  @Column(name="expires_at",nullable=false) Instant expiresAt;
  // Legacy column name retained; now holds an opaque salted HMAC verifier, not an OTP.
  String verificationSid;
  int attempts;
  boolean consumed;
  protected PhoneChallenge() {}
  PhoneChallenge(String phoneHash, Instant now) {
    id=java.util.UUID.randomUUID().toString();
    this.phoneHash=phoneHash;
    createdAt=now;
    expiresAt=now.plusSeconds(VALIDITY_SECONDS);
  }
}
