package com.deliveryapp.account;
import com.deliveryapp.restaurant.RestaurantService;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
class FavoritesTest {
  @Test void sameContactPhoneDoesNotShareFavoritesAcrossLoginAccounts(){
    var accounts=mock(AccountService.class);
    var restaurants=mock(RestaurantService.class);
    var google=new AuthenticatedUser("google","buyer@gmail.com");
    var whatsapp=new AuthenticatedUser("whatsapp","","+201012345678");
    var g=new AccountEntity(google.uid(),google.email(),AccountRole.CUSTOMER,AccountStatus.ACTIVE);
    var w=new AccountEntity(whatsapp.uid(),"",AccountRole.CUSTOMER,AccountStatus.ACTIVE);
    g.updateProfile("Buyer","+201012345678");
    w.updateProfile("Buyer","+201012345678");
    when(accounts.requireActive(google)).thenReturn(g);
    when(accounts.requireActive(whatsapp)).thenReturn(w);
    var controller=new FavoritesController(accounts,restaurants);
    assertTrue(controller.save(google,"restaurant",true).contains("restaurant"));
    assertTrue(controller.list(whatsapp).isEmpty());
    assertEquals(1,controller.list(google).size());
    assertTrue(controller.save(google,"restaurant",false).isEmpty());
  }
}
