package com.deliveryapp.notification;
import com.google.firebase.messaging.*;
import org.springframework.stereotype.Component;
@Component
public class FirebasePushSender {
  public static class SendFailure extends RuntimeException {
    final MessagingErrorCode code;
    public SendFailure(MessagingErrorCode code) {
      super("Push delivery failed");
      this.code=code;
    }
  }
  public void send(String token,String tag) {
    // Keep customer and order details off shared lock screens.
    try {
      FirebaseMessaging.getInstance().send(Message.builder().setToken(token)
      .putData("title","Kapinda · كابيندا")
      .putData("body","لديك تحديث جديد للطلبات · You have an order update")
      .putData("tag",tag)
      .setAndroidConfig(androidNotification("Kapinda | كابيندا", "لديك تحديث بشأن طلبك | You have an order update", tag))
      .setWebpushConfig(WebpushConfig.builder().putHeader("TTL","3600").build()).build());
    } catch(FirebaseMessagingException e) {
      throw new SendFailure(e.getMessagingErrorCode());
    }
  }
  void sendOrderStatus(String token, String tag, OrderStatusCopy copy) {
    sendMessage(token, tag, copy.titleAr() + " | " + copy.titleEn(),
        copy.messageAr() + " | " + copy.messageEn(), null);
  }

  public void sendBroadcast(String token,String tag,String title,String body) {
    sendBroadcast(token, tag, title, body, null);
  }

  public void sendBroadcast(String token, String tag, String title, String body, String restaurantId) {
    sendMessage(token, tag, title, body, restaurantId);
  }

  private void sendMessage(String token, String tag, String title, String body, String restaurantId) {
    try {
      var message = Message.builder().setToken(token).putData("title", title).putData("body", body).putData("tag", tag);
      if (restaurantId != null) message.putData("offerRestaurantId", restaurantId);
      FirebaseMessaging.getInstance().send(message
        .setAndroidConfig(androidNotification(title, body, tag))
        .setWebpushConfig(WebpushConfig.builder().putHeader("TTL", "3600").build()).build());
    } catch(FirebaseMessagingException e) {
      throw new SendFailure(e.getMessagingErrorCode());
    }
  }

  private static AndroidConfig androidNotification(String title, String body, String tag) {
    return AndroidConfig.builder()
        .setTtl(3_600_000L)
        .setNotification(AndroidNotification.builder()
            .setTitle(title)
            .setBody(body)
            .setTag(tag)
            .setVisibility(AndroidNotification.Visibility.PRIVATE)
            .build())
        .build();
  }
}
