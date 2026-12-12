package com.deliveryapp.account;
import java.util.Set;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api/account/me/favorites")
public class FavoritesController {
  private final AccountService accounts;
  private final com.deliveryapp.restaurant.RestaurantService restaurants;
  public FavoritesController(AccountService accounts,com.deliveryapp.restaurant.RestaurantService restaurants){
    this.accounts=accounts;
    this.restaurants=restaurants;
  }
  @GetMapping @Transactional(readOnly=true)
  public Set<String> list(@RequestAttribute AuthenticatedUser authenticatedUser){
    return Set.copyOf(accounts.requireActive(authenticatedUser).getFavorites());
  }
  @PutMapping("/{restaurantId}") @Transactional
  public Set<String> save(@RequestAttribute AuthenticatedUser authenticatedUser,@PathVariable String restaurantId,@RequestParam boolean saved){
    var account=accounts.requireActive(authenticatedUser);
    if(saved){
      restaurants.findPublicById(restaurantId);
      account.getFavorites().add(restaurantId);
    }else account.getFavorites().remove(restaurantId);
    return Set.copyOf(account.getFavorites());
  }
}
