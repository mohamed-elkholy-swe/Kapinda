package com.deliveryapp.account;

public record AuthenticatedUser(String uid, String email, String verifiedPhone) {
  public AuthenticatedUser(String uid,String email) {
    this(uid,email,null);
  }
}
