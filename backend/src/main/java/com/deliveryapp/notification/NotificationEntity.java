package com.deliveryapp.notification;
import jakarta.persistence.*;
import java.time.Instant;
@Entity @Table(name="notifications", indexes=@Index(name="notification_recipient_idx",columnList="recipientUid"))
public class NotificationEntity {
  @Id private String id;
  @Column(nullable=false) private String recipientUid;
  @Column(nullable=false) private Long orderId;
  @Column(nullable=false) private String status;
  @Column(nullable=false) private Instant createdAt;
  @Column(name="is_read",nullable=false) private boolean read;
  @Column(nullable=false,columnDefinition="boolean default false") private boolean dismissed;
  @Column(length=120) private String titleAr;
  @Column(length=120) private String titleEn;
  @Column(length=500) private String messageAr;
  @Column(length=500) private String messageEn;
  @Column(length=100) private String offerRestaurantId;

  public String getOfferRestaurantId() { return offerRestaurantId; }
  void setOfferRestaurantId(String restaurantId) { offerRestaurantId = restaurantId; }

  // Broadcasts have no order; zero preserves the existing non-null order column.
  public static final long BROADCAST_ORDER_ID = 0L;
  public static NotificationEntity broadcast(String uid, String campaign, String kind, String titleAr, String titleEn, String messageAr, String messageEn) {
    var n = new NotificationEntity(uid, BROADCAST_ORDER_ID, kind);
    n.id = uid + ":broadcast:" + campaign;
    n.titleAr=titleAr;
    n.titleEn=titleEn;
    n.messageAr=messageAr;
    n.messageEn=messageEn;
    return n;
  }
  public boolean isBroadcast(){
    return Long.valueOf(BROADCAST_ORDER_ID).equals(orderId);
  }
  public String getTitleAr(){
    return titleAr;
  }
  public String getTitleEn(){
    return titleEn;
  }
  public String getMessageAr(){
    return messageAr;
  }
  public String getMessageEn(){
    return messageEn;
  }
  public boolean isDismissed(){
    return dismissed;
  }
  protected NotificationEntity() {}
  public NotificationEntity(String uid, Long orderId, String status) {
    this.id=uid+":"+orderId+":"+status;
    this.recipientUid=uid;
    this.orderId=orderId;
    this.status=status;
    this.createdAt=Instant.now();
  }
  public String getId(){
    return id;
  }
  public Long getOrderId(){
    return orderId;
  }
  public String getStatus(){
    return status;
  }
  public Instant getCreatedAt(){
    return createdAt;
  }
  public boolean isRead(){
    return read;
  }
  public void markRead(){
    read=true;
  }
}
