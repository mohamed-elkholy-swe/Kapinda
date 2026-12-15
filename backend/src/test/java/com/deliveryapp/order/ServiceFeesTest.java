package com.deliveryapp.order;

import com.deliveryapp.account.AccountRole;
import com.deliveryapp.account.AccountService;
import com.deliveryapp.account.AuthenticatedUser;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class ServiceFeesTest {
  @Test void adminUpdateBindsAuthenticatedUserAndSavesFee() throws Exception {
    var jdbc = mock(JdbcTemplate.class);
    var accounts = mock(AccountService.class);
    var admin = new AuthenticatedUser("admin", "");
    var mvc = MockMvcBuilders.standaloneSetup(new ServiceFees(jdbc, accounts)).build();

    mvc.perform(put("/api/admin/service-fee").requestAttr("authenticatedUser", admin)
        .contentType(MediaType.APPLICATION_JSON)
        .content("""
            {"mode":"PERCENTAGE","amount":10}
            """))
        .andExpect(status().isOk());

    verify(accounts).requireRole(admin, AccountRole.ADMIN);
    verify(jdbc).update("UPDATE service_fee_settings SET mode = ?, amount = ? WHERE id = 1",
        "PERCENTAGE", 10);
  }
}
