package com.deliveryapp.config;

import com.deliveryapp.auth.PhoneIdentity;
import java.util.Map;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class AllowedLoginTest {
  @Test void firebaseProvidersOtherThanKapindaCustomSmsAreRejected() {
    for (String provider : new String[]{
      "google.com", "password", "phone", "anonymous", "facebook.com", "custom"}) {
      assertFalse(FirebaseAuthenticationFilter.isAllowedLogin("user", Map.of("firebase", Map.of("sign_in_provider", provider), "email_verified", true)));
    }
    assertFalse(FirebaseAuthenticationFilter.isAllowedLogin("user", Map.of()));
  }
  @Test void customLoginMustBeVerifiedPhoneIdentity() {
    String phone = "+201012345678";
    String uid = PhoneIdentity.uid(phone);
    var claims = Map.<String,Object>of("firebase", Map.of("sign_in_provider", "custom"), "login_method", "phone", "verified_phone", phone);
    assertTrue(FirebaseAuthenticationFilter.isAllowedLogin(uid, claims));
    assertFalse(FirebaseAuthenticationFilter.isAllowedLogin("google-user", claims));
    assertFalse(FirebaseAuthenticationFilter.isAllowedLogin(uid, Map.of("firebase", Map.of("sign_in_provider", "custom"), "login_method", "phone")));
    assertFalse(FirebaseAuthenticationFilter.isAllowedLogin(uid,
      Map.of("firebase", Map.of("sign_in_provider", "custom"), "login_method", "whatsapp", "verified_phone", phone)));
    assertFalse(FirebaseAuthenticationFilter.isAllowedLogin(uid,
      Map.of("firebase", Map.of("sign_in_provider", "google.com"), "login_method", "phone", "verified_phone", phone)));
  }
}
