package com.deliveryapp.config;

import static org.junit.jupiter.api.Assertions.*;
import java.nio.file.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.boot.SpringApplication;

class LocalDotEnvEnvironmentTest {
  @TempDir Path temp;
  @Test void loadsLocalSmsProviderSettings() throws Exception {
    Path file = temp.resolve(".env");
    Files.writeString(file, """
      PHONE_LOGIN_ENABLED=true
      PHONE_OTP_SECRET=test-otp-secret
      ZADX_BASE_URL=https://sms.example.test
      ZADX_API_KEY=test-key
      ZADX_API_SECRET=test-secret
      """);
    var environment = new MockEnvironment().withProperty("delivery.env-file", file.toString());
    new LocalDotEnvEnvironment().postProcessEnvironment(environment, new SpringApplication());
    assertEquals("true", environment.getProperty("PHONE_LOGIN_ENABLED"));
    assertEquals("test-otp-secret", environment.getProperty("PHONE_OTP_SECRET"));
    assertEquals("https://sms.example.test", environment.getProperty("ZADX_BASE_URL"));
    assertEquals("test-key", environment.getProperty("ZADX_API_KEY"));
    assertEquals("test-secret", environment.getProperty("ZADX_API_SECRET"));
  }
  @Test void preservesQuotedPasswordsAndWindowsPathsWithoutImportingBrowserSettings() throws Exception {
    Path file = temp.resolve(".env");
    Files.writeString(file, "DATABASE_PASSWORD=\"test#value=with\\backslash\"\nEXPO_PUBLIC_FIREBASE_PROJECT_ID=test-project\nEXPO_PUBLIC_FIREBASE_API_KEY=not-needed\nFIREBASE_CREDENTIALS_PATH='" + temp.resolve("service-account.json") + "'\n");
    var values = LocalDotEnvEnvironment.read(file);
    assertEquals("test#value=with\\backslash", values.get("DATABASE_PASSWORD"));
    assertEquals("test-project", values.get("FIREBASE_PROJECT_ID"));
    assertEquals(temp.resolve("service-account.json").toString(), values.get("FIREBASE_CREDENTIALS_PATH"));
    assertFalse(values.containsKey("EXPO_PUBLIC_FIREBASE_API_KEY"));
  }
  @Test void credentialPathsResolveFromEnvDirectory() throws Exception {
    Path backend = Files.createDirectory(temp.resolve("backend"));
    Path file = backend.resolve(".env");
    Files.writeString(file, "FIREBASE_CREDENTIALS_PATH=./config/key.json\n");
    assertEquals(temp.resolve("backend/config/key.json").toString(), LocalDotEnvEnvironment.read(file).get("FIREBASE_CREDENTIALS_PATH"));
  }
  @Test void startupLoadsDotEnvAndPreservesExplicitOverrides() throws Exception {
    Path file = temp.resolve(".env");
    Files.writeString(file, "DATABASE_USERNAME=local-user\nDATABASE_PASSWORD=test-secret\n");
    var environment = new MockEnvironment().withProperty("delivery.env-file", file.toString()).withProperty("DATABASE_USERNAME", "override-user");
    new LocalDotEnvEnvironment().postProcessEnvironment(environment, new SpringApplication());
    assertEquals("override-user", environment.getProperty("DATABASE_USERNAME"));
    assertEquals("test-secret", environment.getProperty("DATABASE_PASSWORD"));
  }
  @Test void emptyIdeEnvironmentFieldsDoNotHideTheDotEnvValues() throws Exception {
    Path file = temp.resolve(".env");
    Files.writeString(file, "DATABASE_URL=jdbc:postgresql://localhost/example\nEXPO_PUBLIC_FIREBASE_PROJECT_ID=test-project\n");
    var environment = new MockEnvironment().withProperty("delivery.env-file", file.toString()).withProperty("DATABASE_URL", "").withProperty("FIREBASE_PROJECT_ID", "");
    new LocalDotEnvEnvironment().postProcessEnvironment(environment, new SpringApplication());
    assertEquals("jdbc:postgresql://localhost/example", environment.getProperty("DATABASE_URL"));
    assertEquals("test-project", environment.getProperty("FIREBASE_PROJECT_ID"));
  }

  @Test void readsRoutingSettingsFromDotEnv() throws Exception {
    Path file = temp.resolve(".env");
    Files.writeString(file, "GEOAPIFY_API_KEY=test-key\nKAPINDA_ROUTING_BASE_URL=http://localhost:5000\n");
    var environment = new MockEnvironment().withProperty("delivery.env-file", file.toString());
    new LocalDotEnvEnvironment().postProcessEnvironment(environment, new SpringApplication());
    assertEquals("test-key", environment.getProperty("GEOAPIFY_API_KEY"));
    assertEquals("http://localhost:5000", environment.getProperty("KAPINDA_ROUTING_BASE_URL"));
  }
}
