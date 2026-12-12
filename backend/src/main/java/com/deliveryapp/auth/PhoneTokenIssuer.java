package com.deliveryapp.auth;
import com.google.firebase.auth.FirebaseAuth;
import java.util.Map;
import org.springframework.stereotype.Component;
@Component
public class PhoneTokenIssuer {
  public String issue(String phone) throws Exception {
    return FirebaseAuth.getInstance().createCustomToken(PhoneIdentity.uid(phone),Map.of("login_method","phone","verified_phone",phone));
  }
}
