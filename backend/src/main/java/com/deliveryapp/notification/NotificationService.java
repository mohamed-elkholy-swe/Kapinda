package com.deliveryapp.notification;

import com.deliveryapp.account.*;
import com.deliveryapp.order.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class NotificationService {
  private PushService push;
  @org.springframework.beans.factory.annotation.Autowired
  public void setPush(PushService push) {
    this.push=push;
  }
  private final AccountService accounts;
  private final OrderRepository orders;
  private final NotificationRepository notifications;
  private final AccountRepository accountRepository;

  public NotificationService(AccountService accounts, OrderRepository orders, NotificationRepository notifications, AccountRepository accountRepository) {
    this.accounts=accounts;
    this.orders=orders;
    this.notifications=notifications;
    this.accountRepository=accountRepository;
  }

  public static boolean visible(AccountEntity account, OrderEntity order) {
    if(account.getStatus()!=AccountStatus.ACTIVE) return false;
    return switch(account.getRole()) {
      case ADMIN, SUB_ADMIN -> true;
      case CUSTOMER -> account.getUid().equals(order.getCustomerUid());
      case RESTAURANT -> order.getItems().stream().anyMatch(i->account.getRestaurantIds().contains(i.getRestaurantId()));
      case DELIVERY -> account.getUid().equals(order.getDeliveryPersonUid()) || order.getDeliveryPersonUid()==null;
    };
  }

  public static boolean eligible(AccountEntity account, OrderEntity order, String status) {
    return visible(account,order);
  }

  public record Item(String id, Long orderId, String status, java.time.Instant createdAt, boolean read, String target, String titleAr, String titleEn, String messageAr, String messageEn, String offerRestaurantId) {}

  @Transactional(readOnly=true)
  public List<Item> list(AuthenticatedUser user) {
    var account=accounts.requireActive(user);
    var accessible=new HashMap<Long,OrderEntity>();
    orders.findAll().stream().filter(o->visible(account,o)).forEach(o->accessible.put(o.getId(),o));
    return notifications.findByRecipientUidOrderByCreatedAtDesc(user.uid()).stream()
      .filter(n->!n.isDismissed() && (n.isBroadcast() ? account.getRole()==AccountRole.CUSTOMER : accessible.containsKey(n.getOrderId()) && eligible(account,accessible.get(n.getOrderId()),n.getStatus())))
      .limit(100).map(n -> toItem(n, account)).toList();
  }

  private Item toItem(NotificationEntity notice, AccountEntity account) {
    String destination = notice.isBroadcast() ? "browse" : target(account);
    if ("orders".equals(destination)) {
      for (OrderStatus status : OrderStatus.values()) {
        if (!status.name().equals(notice.getStatus())) continue;
        var copy = OrderStatusCopy.forStatus(status);
        return new Item(notice.getId(), notice.getOrderId(), notice.getStatus(), notice.getCreatedAt(),
            notice.isRead(), destination, copy.titleAr(), copy.titleEn(), copy.messageAr(), copy.messageEn(),
            notice.getOfferRestaurantId());
      }
    }
    return new Item(notice.getId(), notice.getOrderId(), notice.getStatus(), notice.getCreatedAt(),
        notice.isRead(), destination, notice.getTitleAr(), notice.getTitleEn(), notice.getMessageAr(),
        notice.getMessageEn(), notice.getOfferRestaurantId());
  }

  private String target(AccountEntity account) {
    return switch(account.getRole()) {
      case ADMIN,SUB_ADMIN -> "admin";
      case RESTAURANT -> "restaurantOrders";
      case DELIVERY -> "delivery";
      case CUSTOMER -> "orders";
    };
  }

  @Transactional
  public void record(OrderEntity order, String actorUid) {
    // Exclude the acting account across all its devices and from notification history.
    for(var account:accountRepository.findAll()) if(!account.getUid().equals(actorUid) && eligible(account,order,order.getStatus().name())) {
      String id=account.getUid()+":"+order.getId()+":"+order.getStatus().name();
      int inserted=notifications.insertOnce(id,account.getUid(),order.getId(),order.getStatus().name());
      if(inserted>0 && push!=null) push.enqueue(id,account.getUid(),order.getId(),order.getStatus().name());
    }
  }

  @Transactional
  public int broadcast(String kind,String titleAr,String titleEn,String messageAr,String messageEn) {
    return broadcast(kind, titleAr, titleEn, messageAr, messageEn, null);
  }

  @Transactional
  public int broadcast(String kind, String titleAr, String titleEn, String messageAr, String messageEn, String restaurantId) {
    if(!Set.of("OFFER","GENERAL","ANNOUNCEMENT").contains(kind)) throw new IllegalArgumentException("Invalid notification category");
    String campaign=UUID.randomUUID().toString();
    int count=0;
    for(var account:accountRepository.findAll()) {
      if(account.getRole()!=AccountRole.CUSTOMER || account.getStatus()!=AccountStatus.ACTIVE) continue;
      var notification=NotificationEntity.broadcast(account.getUid(),campaign,kind,titleAr,titleEn,messageAr,messageEn);
      if ("OFFER".equals(kind)) notification.setOfferRestaurantId(restaurantId);
      notifications.save(notification);
      if(push!=null) push.enqueueBroadcast(notification,account.getUid());
      count++;
    }
    return count;
  }

  @Transactional
  public void read(AuthenticatedUser user,String id) {
    var account=accounts.requireActive(user);
    var notification=notifications.findByIdAndRecipientUid(id,user.uid()).orElseThrow(()->new SecurityException("Notification not available"));
    if(notification.isBroadcast()) {
      if(notification.isDismissed() || account.getRole()!=AccountRole.CUSTOMER) throw new SecurityException("Notification not available");
      notification.markRead();
      return;
    }
    var order=orders.findById(notification.getOrderId()).orElseThrow(()->new SecurityException("Notification not available"));
    if(notification.isDismissed() || !eligible(account,order,notification.getStatus())) throw new SecurityException("Notification not available");
    notification.markRead();
  }

  @Transactional
  public void readAll(AuthenticatedUser user) {
    accounts.requireActive(user);
    notifications.markAllRead(user.uid());
  }

  @Transactional
  public void removeAll(AuthenticatedUser user) {
    accounts.requireActive(user);
    notifications.dismissAll(user.uid());
  }
}
