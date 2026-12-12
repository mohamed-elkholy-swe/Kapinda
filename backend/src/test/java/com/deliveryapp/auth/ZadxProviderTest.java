package com.deliveryapp.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class ZadxProviderTest {
  @Test void otpVerifierUsesSaltAndSecretAndRejectsLegacyChallenges() {
    byte[] key=new byte[32], other=new byte[32];
    new java.security.SecureRandom().nextBytes(key);
    new java.security.SecureRandom().nextBytes(other);
    String verifier=ZadxOtpProvider.verifier(key,"012345");
    assertNotEquals(verifier,ZadxOtpProvider.verifier(key,"012345"));
    assertTrue(ZadxOtpProvider.matches(key,verifier,"012345"));
    assertFalse(ZadxOtpProvider.matches(key,verifier,"012346"));
    assertFalse(ZadxOtpProvider.matches(other,verifier,"012345"));
    assertFalse(ZadxOtpProvider.matches(key,"VElegacy","012345"));
    assertFalse(ZadxOtpProvider.matches(key,verifier,"12345"));
    assertFalse(ZadxOtpProvider.matches(new byte[0],verifier,"012345"));
  }

  @Test void otpEndpointPreservesProviderBasePath() {
    assertEquals("https://example.com/api/otp/send",
        ZadxOtpProvider.otpEndpoint("https://example.com/api/").toString());
    assertNull(ZadxOtpProvider.otpEndpoint("http://example.com"));
    assertNull(ZadxOtpProvider.otpEndpoint(""));
  }

  @Test void providerMustAcknowledgeSubmission() throws Exception {
    ObjectMapper json = new ObjectMapper();
    assertTrue(ZadxOtpProvider.accepted(json.readTree("{\"status\":\"queued\",\"id\":4127}")));
    assertFalse(ZadxOtpProvider.accepted(json.readTree("{\"status\":\"failed\",\"id\":4127}")));
    assertFalse(ZadxOtpProvider.accepted(json.readTree("{\"status\":\"queued\"}")));
  }
}
