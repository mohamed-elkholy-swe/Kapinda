package com.deliveryapp.account;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Slice;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AccountRepository extends JpaRepository<AccountEntity, String> {
  interface CustomerRanking {
    String getUid();
    String getDisplayName();
    String getEmail();
    long getDeliveredOrders();
  }

  @Query("""
    select a.uid as uid, a.displayName as displayName, a.email as email, count(o.id) as deliveredOrders
    from AccountEntity a left join OrderEntity o on o.customerUid = a.uid
      and o.status = com.deliveryapp.order.OrderStatus.DELIVERED
    where a.role = com.deliveryapp.account.AccountRole.CUSTOMER
      and a.status <> com.deliveryapp.account.AccountStatus.REMOVED
    group by a.uid, a.displayName, a.email
    order by case when :ascending = true then count(o.id) else -count(o.id) end, a.uid
    """)
  Slice<CustomerRanking> rankCustomers(@Param("ascending") boolean ascending, Pageable pageable);

  @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
  java.util.Optional<AccountEntity> findByUid(String uid);

  @org.springframework.data.jpa.repository.Query("""
    select a from AccountEntity a where a.status <> com.deliveryapp.account.AccountStatus.REMOVED and (:role is null or a.role = :role) and (
      lower(a.email) like lower(concat('%', :search, '%'))
      or lower(coalesce(a.displayName, '')) like lower(concat('%', :search, '%'))
      or coalesce(a.phoneNumber, '') like concat('%', :search, '%')
      or a.uid = :search
    ) order by a.email
    """)
  java.util.List<AccountEntity> search(@org.springframework.data.repository.query.Param("search") String search,
    @org.springframework.data.repository.query.Param("role") AccountRole role, org.springframework.data.domain.Pageable pageable);
}
