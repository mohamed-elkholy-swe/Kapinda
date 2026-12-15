package com.deliveryapp.order;

import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DeliveryService {
  private com.deliveryapp.notification.NotificationService notifications;
  @org.springframework.beans.factory.annotation.Autowired
  public void setNotifications(com.deliveryapp.notification.NotificationService notifications) {
    this.notifications=notifications;
  }
  private void notifyOrder(OrderEntity order, String actorUid) {
    if(notifications!=null) notifications.record(order, actorUid);
  }
  private final OrderRepository repository;
  private final OrderService orders;
  public DeliveryService(OrderRepository repository, OrderService orders) {
    this.repository = repository;
    this.orders = orders;
  }
  public record Task(boolean assignedToMe, boolean assignedToOther, boolean canClaim, boolean canUpdate, OrderResponse order) {}
  @Transactional(readOnly = true)
  public List<Task> list(String uid) {
    return list(uid, false);
  }
  @Transactional(readOnly = true)
  public List<Task> list(String uid, boolean supervisor) {
    var source = supervisor ? repository.findAll().stream()
      .filter(order -> order.getDeliveryPersonUid() != null || java.util.Set.of(OrderStatus.PLACED, OrderStatus.ACCEPTED, OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED).contains(order.getStatus()))
      .sorted(java.util.Comparator.comparing(OrderEntity::getCreatedAt).reversed()).toList() : repository.findDeliveryTasks(uid);
    return tasks(source, uid, supervisor);
  }
  @Transactional(readOnly = true)
  public List<Task> listAll(String uid, boolean supervisor) {
    if (!supervisor) return list(uid, false);
    var source = repository.findAll().stream()
      .sorted(java.util.Comparator.comparing(OrderEntity::getCreatedAt).reversed()).toList();
    return tasks(source, uid, true);
  }
  private List<Task> tasks(List<OrderEntity> source, String uid, boolean supervisor) {
    return source.stream().map(order -> {
      boolean mine = uid.equals(order.getDeliveryPersonUid());
      boolean assigned = order.getDeliveryPersonUid() != null;
      return new Task(mine, assigned && !mine, !assigned && order.getStatus() == OrderStatus.READY,
        assigned && (mine || supervisor) && (order.getStatus() == OrderStatus.READY || order.getStatus() == OrderStatus.OUT_FOR_DELIVERY), orders.toResponse(order));
    }).toList();
  }
  @Transactional
  public void claim(String uid, Long id) {
    OrderEntity order = repository.lockById(id).orElseThrow(() -> new OrderNotFoundException(String.valueOf(id)));
    if (order.getStatus() != OrderStatus.READY || (order.getDeliveryPersonUid() != null && !uid.equals(order.getDeliveryPersonUid())))
      throw new IllegalArgumentException("This order is no longer available for collection");
    order.assignDeliveryPerson(uid);
  }
  @Transactional
  public void update(String uid, Long id, OrderStatus next) {
    update(uid, id, next, false);
  }
  @Transactional
  public void update(String uid, Long id, OrderStatus next, boolean supervisor) {
    var order = lockAssigned(uid, id, supervisor);
    boolean allowed = (order.getStatus() == OrderStatus.READY && next == OrderStatus.OUT_FOR_DELIVERY)
      || (order.getStatus() == OrderStatus.OUT_FOR_DELIVERY && next == OrderStatus.DELIVERED);
    if (!allowed) throw new IllegalArgumentException("Delivery status can only move from ready to out for delivery to delivered");
    order.setStatus(next);
    notifyOrder(order, uid);
  }

  @Transactional
  public void cancel(String uid, Long id, String reason, boolean supervisor) {
    var order = lockAssigned(uid, id, supervisor);
    if (order.getStatus() != OrderStatus.READY && order.getStatus() != OrderStatus.OUT_FOR_DELIVERY
        && order.getStatus() != OrderStatus.CANCELLED) {
      throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,
        "يمكن إلغاء الطلب أثناء انتظار الاستلام أو التوصيل. / Only deliveries awaiting pickup or on the way can be cancelled.");
    }
    orders.cancelLocked(order, reason, uid);
  }

  private OrderEntity lockAssigned(String uid, Long id, boolean supervisor) {
    var order = repository.lockById(id).orElseThrow(() -> new OrderNotFoundException(String.valueOf(id)));
    if (!supervisor && !uid.equals(order.getDeliveryPersonUid())) throw new SecurityException("This delivery is not assigned to you");
    if (order.getDeliveryPersonUid() == null) throw new IllegalArgumentException("Claim this order before starting delivery");
    return order;
  }
}
