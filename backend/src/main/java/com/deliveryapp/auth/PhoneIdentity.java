package com.deliveryapp.auth;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
public final class PhoneIdentity {
  private PhoneIdentity() {}
  public static String normalize(String value) {
    String phone=value == null ? "" : value.replaceAll("[\\s()\\-]", "");
    if (phone.matches("01[0125][0-9]{8}")) phone="+2"+phone;
    if (!phone.matches("\\+201[0125][0-9]{8}")) throw new IllegalArgumentException("Enter a valid Egyptian mobile number / أدخل رقم موبايل مصري صحيح");
    return phone;
  }
  public static String hash(String phone) {
    try {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(("kapinda-whatsapp:"+normalize(phone)).getBytes(StandardCharsets.UTF_8)));
    }
    catch (java.security.NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
  // Never find accounts by profile/contact phone or attach this as a Firebase phone provider.
  public static String uid(String phone) {
    return "whatsapp_"+hash(phone);
  }
}
