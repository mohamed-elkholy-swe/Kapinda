package com.deliveryapp.notification;

import com.deliveryapp.order.OrderStatus;

record OrderStatusCopy(String titleAr, String titleEn, String messageAr, String messageEn) {
  static OrderStatusCopy forStatus(OrderStatus status) {
    return switch (status) {
      case PLACED -> new OrderStatusCopy("استلمنا طلبك!", "We got your order!",
          "هنبلغك أول ما المتجر يأكد طلبك.", "We’ll let you know when the store confirms it.");
      case ACCEPTED -> new OrderStatusCopy("طلبك اتأكد!", "Your order is confirmed!",
          "المتجر أكد طلبك وهنبلغك لما يبدأ التجهيز.", "The store accepted your order. We’ll let you know when it starts preparing it.");
      case PREPARING -> new OrderStatusCopy("طلبك بيتجهز", "We’re getting your order ready",
          "المتجر بيجهّز طلبك دلوقتي.", "The store is preparing your order.");
      case READY -> new OrderStatusCopy("طلبك جاهز للتوصيل!", "Your order is ready for delivery!",
          "هنبلغك أول ما المندوب يتحرك بطلبك.", "We’ll let you know when your courier is on the way.");
      case OUT_FOR_DELIVERY -> new OrderStatusCopy("طلبك في الطريق ليك!", "Your order is on its way!",
          "المندوب في الطريق ليك. خلّي تليفونك قريب لو احتاج يكلمك.", "Your courier is on the way. Keep your phone handy in case they need to reach you.");
      case DELIVERED -> new OrderStatusCopy("طلبك وصل!", "Your order was delivered!",
          "شكرًا إنك طلبت من كابيندا.", "Thanks for ordering with Kapinda.");
      case CANCELLED -> new OrderStatusCopy("طلبك اتلغى", "Your order was cancelled",
          "لو محتاج مساعدة، كلمنا من صفحة طلباتك.", "If you need help, you can contact support from your Orders page.");
    };
  }
}
