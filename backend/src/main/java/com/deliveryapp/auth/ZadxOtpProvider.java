package com.deliveryapp.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Component
public class ZadxOtpProvider {
  private static final org.slf4j.Logger LOG = org.slf4j.LoggerFactory.getLogger(ZadxOtpProvider.class);
  private static final SecureRandom RANDOM = new SecureRandom();
  private final URI endpoint;
  private final String apiKey;
  private final String apiSecret;
  private final byte[] otpKey;
  private final boolean enabled;
  private final ObjectMapper json;
  private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

  public ZadxOtpProvider(@Value("${phone.login.enabled:false}") boolean enabled,
      @Value("${zadx.base-url:}") String baseUrl,
      @Value("${zadx.api-key:}") String apiKey,
      @Value("${zadx.api-secret:}") String apiSecret,
      @Value("${phone.login.otp-secret:}") String otpSecret, ObjectMapper json) {
    this.enabled = enabled;
    this.endpoint = otpEndpoint(baseUrl);
    this.apiKey = apiKey;
    this.apiSecret = apiSecret;
    this.otpKey = decodeKey(otpSecret);
    this.json = json;
  }

  public boolean available() {
    return enabled && endpoint != null && !apiKey.isBlank() && !apiSecret.isBlank()
        && otpKey.length >= 32 && !com.google.firebase.FirebaseApp.getApps().isEmpty();
  }

  static URI otpEndpoint(String baseUrl) {
    try {
      URI base = URI.create(baseUrl.strip());
      if (!"https".equalsIgnoreCase(base.getScheme()) || base.getHost() == null
          || base.getRawUserInfo() != null || base.getRawQuery() != null || base.getRawFragment() != null) return null;
      return URI.create(base.toString().replaceAll("/+$", "") + "/otp/send");
    } catch (IllegalArgumentException ex) {
      return null;
    }
  }

  public void requireAvailable() {
    if (!available()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
        "SMS sign-in is not available yet / تسجيل الدخول برقم الموبايل غير متاح حالياً");
  }

  public String send(String phone, String language) {
    requireAvailable();
    String code=String.format(Locale.ROOT,"%06d",RANDOM.nextInt(1_000_000));
    String verifier=verifier(otpKey,code);
    long startedAt = System.nanoTime();
    try {
      var request = HttpRequest.newBuilder(endpoint)
          .timeout(Duration.ofSeconds(10))
          .header("Content-Type", "application/json")
          .header("X-Api-Key", apiKey)
          .header("X-Api-Secret", apiSecret)
          .header("Idempotency-Key", UUID.randomUUID().toString())
          .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(
              Map.of("to", PhoneIdentity.normalize(phone), "otp", code)))).build();
      var response=client.send(request,HttpResponse.BodyHandlers.ofString());
      LOG.debug("ZADX OTP response: HTTP {}, latencyMs={}", response.statusCode(),
          Duration.ofNanos(System.nanoTime() - startedAt).toMillis());
      if (response.statusCode()==429) throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
          "Please wait before trying again / يرجى الانتظار قبل المحاولة مرة أخرى");
      if (response.statusCode() != 202) throw unavailable();
      var receipt = json.readTree(response.body());
      if (!accepted(receipt)) throw unavailable();
      LOG.debug("ZADX OTP queued: messageId={}", receipt.path("id").asLong());
      // ZADX queued the SMS; OTP itself is never persisted or returned.
      return verifier;
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw unavailable();
    }
    catch (java.io.IOException e) {
      LOG.debug("ZADX OTP I/O failure: type={}", e.getClass().getSimpleName());
      throw unavailable();
    }
  }

  public boolean check(String verifier,String code) {
    requireAvailable();
    return matches(otpKey,verifier,code);
  }

  static boolean accepted(com.fasterxml.jackson.databind.JsonNode response) {
    return response != null && "queued".equals(response.path("status").asText())
        && response.path("id").isIntegralNumber() && response.path("id").asLong() > 0;
  }

  static byte[] decodeKey(String secret) {
    try {
      return Base64.getDecoder().decode(secret);
    }
    catch (IllegalArgumentException e) {
      return new byte[0];
    }
  }

  static String verifier(byte[] key,String code) {
    byte[] nonce=new byte[16];
    RANDOM.nextBytes(nonce);
    String salt=HexFormat.of().formatHex(nonce);
    return "gs1:"+salt+":"+HexFormat.of().formatHex(mac(key,salt,code));
  }

  static boolean matches(byte[] key,String verifier,String code) {
    if (key.length<32 || verifier==null || !verifier.matches("gs1:[0-9a-f]{32}:[0-9a-f]{64}")
        || code==null || !code.matches("[0-9]{6}")) return false;
    String[] parts=verifier.split(":");
    return MessageDigest.isEqual(HexFormat.of().parseHex(parts[2]),mac(key,parts[1],code));
  }

  private static byte[] mac(byte[] key,String salt,String code) {
    try {
      Mac mac=Mac.getInstance("HmacSHA256");
      mac.init(new SecretKeySpec(key,"HmacSHA256"));
      return mac.doFinal(("kapinda-whatsapp-otp:"+salt+":"+code).getBytes(StandardCharsets.UTF_8));
    } catch (java.security.GeneralSecurityException e) {
      throw new IllegalStateException("OTP cryptography unavailable",e);
    }
  }

  private static ResponseStatusException unavailable() {
    return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Could not send the SMS verification code. Try later / تعذر إرسال رمز التحقق، حاول لاحقاً");
  }
}
