package com.deliveryapp.notification;

import com.deliveryapp.account.*;
import com.deliveryapp.order.OrderRepository;
import java.util.*;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class BroadcastNotificationTest {
  final AccountService accounts=mock(AccountService.class);
  final AccountRepository recipients=mock(AccountRepository.class);
  final NotificationRepository inbox=mock(NotificationRepository.class);
  final OrderRepository orders=mock(OrderRepository.class);
  final NotificationService service=new NotificationService(accounts,orders,inbox,recipients);
  AccountEntity customer(String uid,AccountStatus status) {
    return new AccountEntity(uid,"",AccountRole.CUSTOMER,status);
  }
  @Test void broadcastsOnlyToActiveCustomersAndAppearWithoutOrders() {
    var push=mock(PushService.class);
    service.setPush(push);
    var active=customer("active",AccountStatus.ACTIVE);
    when(recipients.findAll()).thenReturn(List.of(active,customer("blocked",AccountStatus.REJECTED),new AccountEntity("admin","",AccountRole.ADMIN,AccountStatus.ACTIVE)));
    assertEquals(1,service.broadcast("OFFER","Deal AR","Deal","Offer AR","Offer"));
    var captured=org.mockito.ArgumentCaptor.forClass(NotificationEntity.class);
    verify(inbox).save(captured.capture());
    var notice=captured.getValue();
    assertTrue(notice.isBroadcast());
    assertEquals("Deal",notice.getTitleEn());
    verify(push).enqueueBroadcast(notice,"active");
    var user=new AuthenticatedUser("active","");
    when(accounts.requireActive(user)).thenReturn(active);
    when(inbox.findByRecipientUidOrderByCreatedAtDesc("active")).thenReturn(List.of(notice));
    assertEquals("Offer",service.list(user).get(0).messageEn());
    when(inbox.findByIdAndRecipientUid(notice.getId(),"active")).thenReturn(Optional.of(notice));
    service.read(user,notice.getId());
    assertTrue(notice.isRead());
    verify(orders,never()).findById(anyLong());
  }
  @Test void nonAdminCannotBroadcast() {
    var user=new AuthenticatedUser("buyer","");
    when(accounts.requireRole(user,AccountRole.ADMIN)).thenThrow(new SecurityException());
    var controller=new AdminNotificationController(accounts,service,mock(com.deliveryapp.config.HomeSettingsService.class));
    assertThrows(SecurityException.class,()->controller.send(user,new AdminNotificationController.Broadcast("OFFER","a","b","c","d")));
    verifyNoInteractions(recipients,inbox);
  }
}
