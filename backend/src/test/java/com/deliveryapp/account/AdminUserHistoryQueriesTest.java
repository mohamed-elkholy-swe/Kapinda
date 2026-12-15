package com.deliveryapp.account;

import com.deliveryapp.order.OrderEntity;
import com.deliveryapp.order.OrderItemEntity;
import com.deliveryapp.order.OrderRepository;
import java.time.Instant;
import java.util.Set;
import org.hibernate.cfg.Configuration;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Query;

class AdminUserHistoryQueriesTest {
  @Test void rankingAndRestaurantHistoryCountsMatchTheEntityMappings() throws Exception {
    var configuration = new Configuration()
      .addAnnotatedClass(AccountEntity.class)
      .addAnnotatedClass(OrderEntity.class)
      .addAnnotatedClass(OrderItemEntity.class)
      .setProperty("hibernate.dialect", "org.hibernate.dialect.PostgreSQLDialect")
      .setProperty("hibernate.boot.allow_jdbc_metadata_access", "false")
      .setProperty("hibernate.hbm2ddl.auto", "none");
    var rankings = AccountRepository.class.getMethod("rankCustomers", boolean.class, Pageable.class)
      .getAnnotation(Query.class);
    var history = OrderRepository.class.getMethod("findRecentRestaurantOrders",
      Set.class, Instant.class, Instant.class, Pageable.class).getAnnotation(Query.class);

    try (var factory = configuration.buildSessionFactory(); var session = factory.openSession()) {
      session.createQuery(rankings.value(), jakarta.persistence.Tuple.class).setParameter("ascending", true);
      session.createQuery(history.value(), OrderEntity.class);
      session.createQuery(history.countQuery(), Long.class);
    }
  }
}
