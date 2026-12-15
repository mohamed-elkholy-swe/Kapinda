package com.deliveryapp.order;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DeliveryAreaRepository extends JpaRepository<DeliveryArea, Integer> {
  List<DeliveryArea> findAllByOrderByIdAsc();
  Optional<DeliveryArea> findByName(String name);
  boolean existsByNameAndIdNot(String name, int id);
}
