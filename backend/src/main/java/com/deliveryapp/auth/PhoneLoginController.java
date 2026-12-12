package com.deliveryapp.auth;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.Map;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping({
  "/api/auth/phone", "/api/auth/whatsapp"})
public class PhoneLoginController {
  private final PhoneLoginService service;
  private final ZadxOtpProvider provider;
  public PhoneLoginController(PhoneLoginService service,ZadxOtpProvider provider){
    this.service=service;
    this.provider=provider;
  }
  public record Start(@NotBlank @Size(max=30) String phone,@Pattern(regexp="ar|en") String language) {}
  public record Verify(@NotBlank @Size(max=40) String challengeId,@NotBlank @Size(max=30) String phone,@NotBlank @Pattern(regexp="[0-9]{6}") String code) {}
  @GetMapping("/status") public Map<String,Boolean> status(){
    return Map.of("available",provider.available());
  }
  @PostMapping("/start") public PhoneLoginService.Started start(@Valid @RequestBody Start request){
    return service.start(request.phone(),request.language());
  }
  @PostMapping("/verify") public Map<String,String> verify(@Valid @RequestBody Verify request){
    return Map.of("customToken",service.verify(request.challengeId(),request.phone(),request.code()));
  }
}
