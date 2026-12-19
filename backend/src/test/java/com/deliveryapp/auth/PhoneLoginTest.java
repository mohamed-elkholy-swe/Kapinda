package com.deliveryapp.auth;
import com.deliveryapp.account.*;
import java.time.Instant;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PhoneLoginTest {
  @Test void normalizedNumbersReturnTheSamePhoneIdentityWithoutLookingUpProfilePhones() {
    assertEquals(PhoneIdentity.uid("01012345678"),PhoneIdentity.uid("+20 101 234 5678"));
    assertNotEquals(PhoneIdentity.uid("01012345678"),PhoneIdentity.uid("01112345678"));
    assertThrows(IllegalArgumentException.class,()->PhoneIdentity.uid("123"));
    var repository=mock(AccountRepository.class);
    String googleUid="google-user", phoneUid=PhoneIdentity.uid("01012345678");
    var google=new AccountEntity(googleUid,"buyer@gmail.com",AccountRole.CUSTOMER,AccountStatus.ACTIVE);
    google.updateProfile("Same person","01012345678");
    when(repository.findById(googleUid)).thenReturn(Optional.of(google));
    when(repository.findById(phoneUid)).thenReturn(Optional.empty());
    when(repository.save(any())).thenAnswer(i->i.getArgument(0));
    var accounts=new AccountService(repository,"01112345678");
    var phoneAccount=accounts.getOrCreate(new AuthenticatedUser(phoneUid,"","+201012345678"));
    assertEquals(phoneUid,phoneAccount.getUid());
    assertEquals("+201012345678",phoneAccount.getPhoneNumber());
    assertEquals("",phoneAccount.getDisplayName());
    assertEquals(AccountRole.CUSTOMER,phoneAccount.getRole());
    assertNotSame(google,phoneAccount);
    assertSame(google,accounts.getOrCreate(new AuthenticatedUser(googleUid,"buyer@gmail.com")));
  }

  @Test void configuredVerifiedPhoneBootstrapsOnlyAnActiveMatchingIdentity() {
    var repository = mock(AccountRepository.class);
    String phone = "+201012345678";
    String uid = PhoneIdentity.uid(phone);
    var verified = new AuthenticatedUser(uid, "", phone);
    var accounts = new AccountService(repository, "01012345678");
    when(repository.save(any())).thenAnswer(call -> call.getArgument(0));

    assertEquals(AccountRole.ADMIN, accounts.getOrCreate(verified).getRole());
    assertEquals(AccountRole.CUSTOMER, accounts.getOrCreate(new AuthenticatedUser("unrelated-uid", "", phone)).getRole());
    assertEquals(AccountRole.CUSTOMER, accounts.getOrCreate(new AuthenticatedUser(uid, "")).getRole());

    var customer = new AccountEntity(uid, "", AccountRole.CUSTOMER, AccountStatus.ACTIVE);
    when(repository.findByUid(uid)).thenReturn(Optional.of(customer));
    assertEquals(AccountRole.ADMIN, accounts.getOrCreate(verified).getRole());

    var removed = new AccountEntity(uid, "", AccountRole.CUSTOMER, AccountStatus.REMOVED);
    when(repository.findByUid(uid)).thenReturn(Optional.of(removed));
    assertEquals(AccountStatus.REMOVED, accounts.getOrCreate(verified).getStatus());
    assertEquals(AccountRole.CUSTOMER, removed.getRole());
  }

  @Test void invalidExpiredAndReplayedCodesNeverIssueTokens() throws Exception {
    var repository=mock(PhoneChallenges.class);
    var provider=mock(ZadxOtpProvider.class);
    var issuer=mock(PhoneTokenIssuer.class);
    var service=new PhoneLoginService(repository,provider,issuer,100);
    var challenge=new PhoneChallenge(PhoneIdentity.hash("01012345678"),Instant.now());
    challenge.verificationSid="VEtest";
    when(repository.lock(challenge.id)).thenReturn(Optional.of(challenge));
    when(provider.check("VEtest","111111")).thenReturn(false);
    assertThrows(ResponseStatusException.class,()->service.verify(challenge.id,"01012345678","111111"));
    assertEquals(1,challenge.attempts);
    verifyNoInteractions(issuer);
    when(provider.check("VEtest","123456")).thenReturn(true);
    when(issuer.issue("+201012345678")).thenReturn("custom-token");
    assertEquals("custom-token",service.verify(challenge.id,"01012345678","123456"));
    assertTrue(challenge.consumed);
    assertThrows(ResponseStatusException.class,()->service.verify(challenge.id,"01012345678","123456"));
    verify(issuer,times(1)).issue("+201012345678");
    challenge.consumed=false;
    challenge.expiresAt=Instant.now().minusSeconds(1);
    assertThrows(ResponseStatusException.class,()->service.verify(challenge.id,"01012345678","123456"));
    challenge.expiresAt=Instant.now().plusSeconds(300);
    challenge.attempts=5;
    assertThrows(ResponseStatusException.class,()->service.verify(challenge.id,"01012345678","123456"));
    verify(issuer,times(1)).issue(any());
  }
  @Test void resendCooldownStopsProviderCallsAndChallengeIsBoundToPhone() {
    var repository=mock(PhoneChallenges.class);
    var provider=mock(ZadxOtpProvider.class);
    var issuer=mock(PhoneTokenIssuer.class);
    var service=new PhoneLoginService(repository,provider,issuer,100);
    when(repository.countByPhoneHashAndCreatedAtAfter(anyString(),any())).thenReturn(1L);
    assertEquals(429,assertThrows(ResponseStatusException.class,()->service.start("01012345678","ar")).getStatusCode().value());
    verify(provider,never()).send(any(),any());
    var challenge=new PhoneChallenge(PhoneIdentity.hash("01012345678"),Instant.now());
    challenge.verificationSid="VEtest";
    when(repository.lock(challenge.id)).thenReturn(Optional.of(challenge));
    assertThrows(ResponseStatusException.class,()->service.verify(challenge.id,"01112345678","123456"));
    verify(provider,never()).check(any(),any());
    verifyNoInteractions(issuer);
  }
  @Test void createsOtpChallengeOnlyAfterRequestingPhoneDelivery() {
    var repository=mock(PhoneChallenges.class);
    var provider=mock(ZadxOtpProvider.class);
    var issuer=mock(PhoneTokenIssuer.class);
    var service=new PhoneLoginService(repository,provider,issuer,100);
    when(provider.send("+201012345678","ar")).thenReturn("VEtest");
    var managed = new PhoneChallenge(PhoneIdentity.hash("01012345678"), Instant.now());
    when(repository.saveAndFlush(any(PhoneChallenge.class))).thenAnswer(invocation -> {
      PhoneChallenge submitted = invocation.getArgument(0);
      managed.id = submitted.id;
      return managed;
    });
    var result=service.start("01012345678","ar");
    var capture=org.mockito.ArgumentCaptor.forClass(PhoneChallenge.class);
    verify(repository).saveAndFlush(capture.capture());
    verify(provider).send("+201012345678","ar");
    assertEquals(capture.getValue().id,result.challengeId());
    assertNull(capture.getValue().verificationSid);
    assertEquals("VEtest", managed.verificationSid);
    assertEquals(600,result.expiresIn());
    assertEquals(60,result.retryAfter());
    assertFalse(managed.consumed);
    verifyNoInteractions(issuer);
  }
}
