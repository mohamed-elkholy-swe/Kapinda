package com.deliveryapp.auth;
import java.time.Instant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PhoneLoginService {
  private static final org.slf4j.Logger LOG = org.slf4j.LoggerFactory.getLogger(PhoneLoginService.class);
  private static final int RESEND_COOLDOWN_SECONDS = 60;
  private final PhoneChallenges challenges;
  private final ZadxOtpProvider provider;
  private final int hourlyLimit;
  private final PhoneTokenIssuer tokens;
  public PhoneLoginService(PhoneChallenges challenges,ZadxOtpProvider provider,PhoneTokenIssuer tokens,@Value("${phone.login.hourly-limit:100}") int hourlyLimit) {
    this.challenges=challenges;
    this.provider=provider;
    this.tokens=tokens;
    this.hourlyLimit=hourlyLimit;
  }
  public record Started(String challengeId,int expiresIn,int retryAfter) {}
  // Serializable count predicates bound sends across instances. Also enable provider-side rate/spend limits.
  @Transactional(isolation=Isolation.SERIALIZABLE,noRollbackFor=ResponseStatusException.class)
  public synchronized Started start(String number,String language) {
    provider.requireAvailable();
    String phone=PhoneIdentity.normalize(number),hash=PhoneIdentity.hash(phone);
    var now=Instant.now();
    if (challenges.countByPhoneHashAndCreatedAtAfter(hash,now.minusSeconds(RESEND_COOLDOWN_SECONDS))>0
        || challenges.countByPhoneHashAndCreatedAtAfter(hash,now.minusSeconds(3600))>=5
        || challenges.countByCreatedAtAfter(now.minusSeconds(3600))>=hourlyLimit)
      throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Please wait before requesting another code / انتظر قبل طلب كود جديد");
    var challenge = challenges.saveAndFlush(new PhoneChallenge(hash, now));
    try {
      challenge.verificationSid=provider.send(phone,language);
    }
    catch(ResponseStatusException e) {
      challenge.consumed=true;
      throw e;
    }
    challenge.expiresAt = Instant.now().plusSeconds(PhoneChallenge.VALIDITY_SECONDS);
    return new Started(challenge.id, PhoneChallenge.VALIDITY_SECONDS, RESEND_COOLDOWN_SECONDS);
  }
  @Transactional(noRollbackFor=ResponseStatusException.class)
  public String verify(String id,String number,String code) {
    provider.requireAvailable();
    String phone=PhoneIdentity.normalize(number);
    var challenge = challenges.lock(id).orElseThrow(() -> rejected("missing_challenge"));
    if (!challenge.phoneHash.equals(PhoneIdentity.hash(phone))) throw rejected("phone_mismatch");
    if (challenge.consumed) throw rejected("already_consumed");
    if (challenge.attempts >= 5) throw rejected("attempt_limit");
    if (!Instant.now().isBefore(challenge.expiresAt)) throw rejected("expired");
    if (challenge.verificationSid == null) throw rejected("missing_verifier");
    challenge.attempts++;
    if (!provider.check(challenge.verificationSid, code)) throw rejected("code_mismatch");
    challenge.consumed=true;
    try {
      return tokens.issue(phone);
    }
    catch(Exception e) {
      throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Could not complete sign-in. Request a new code / تعذر إكمال تسجيل الدخول");
    }
  }
  private static ResponseStatusException rejected(String reason) {
    LOG.debug("Phone OTP verification rejected: reason={}", reason);
    return new ResponseStatusException(HttpStatus.BAD_REQUEST,"Invalid or expired code / الكود غير صحيح أو انتهت صلاحيته");
  }
}
