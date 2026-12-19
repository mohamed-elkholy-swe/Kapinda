# Kapinda

Arabic/English restaurant delivery website for Al Qanater El Khayria.

## Projects

- backend/: Spring Boot API, PostgreSQL and Firebase authentication.
- web/: React/TypeScript website, customer ordering and staff dashboards.
- docs/: API contract and project notes.

See [MOBILE-BUILDS.md](docs/MOBILE-BUILDS.md) for Android and iOS build preparation. Private configuration and local archives are excluded from Git.

## Citrus customer experience

The customer website uses the Citrus design with light/dark and Arabic/English controls, compact restaurant logo rows, scrolling menu-category navigation and a separate reviews screen. Product editing supports single-choice, multiple-choice and text options with optional surcharges; checkout saves order notes and product selections. Favorites are saved per account.

Google and mobile-number sign-in use separate account identities. Kapinda generates and verifies login codes and uses ZADX for SMS delivery. See [CUSTOMER-EXPERIENCE.md](docs/CUSTOMER-EXPERIENCE.md) for setup and release instructions. Deploy the backend before the frontend.

## Run locally

1. Copy backend/.env.example to backend/.env and enter your database and Firebase settings. Put your Firebase service-account JSON in backend/config/firebase-service-account.json. Keep both files private.
2. From backend/, run mvn spring-boot:run, or run DeliveryBackendApplication in IntelliJ. The backend reads .env automatically.
3. Copy web/.env.example to web/.env.local and enter your public Firebase web configuration.
4. From web/, run npm ci and npm run dev. Open the address printed by Vite.

The backend uses port 8080 by default. Kapinda signs in by SMS through ZADX and uses Firebase custom tokens for authenticated requests. Set `PHONE_LOGIN_ENABLED=true` and configure the SMS provider and OTP secret.

To bootstrap a full administrator, set `DELIVERY_ADMIN_PHONES` to the administrator's verified Egyptian mobile number in the backend environment. The account receives the role after SMS sign-in and account sync. Once the role is saved, you can remove the bootstrap value. Assign delivery and restaurant roles to their phone accounts from the admin dashboard.

## Roles

Customers browse restaurants, order and view personal history. Restaurant staff manage assigned restaurants and menus. Delivery staff claim ready orders and update deliveries. Admin and Sub Admin manage all restaurants, deliveries, orders and support settings. Only full Admin can grant Admin access or modify existing Admin accounts.

## Database migrations

Spring Boot runs Flyway automatically when the backend starts. On an empty PostgreSQL database, `V1` creates the schema without starter records. An existing Kapinda database brought up to date by the previous backend release is recorded at baseline `1`. Flyway then applies `V2` for account and order constraints and `V3` to remove retired restaurant columns. Hibernate validates the schema after Flyway runs.

Before the first Render rollout, back up PostgreSQL. For a rolling deployment, set `SPRING_FLYWAY_TARGET=2` for the first deployment so the previous backend can keep reading the old columns while it drains. Once all running instances use the new backend, remove that variable and redeploy. Flyway then applies `V3` automatically. A deployment with the previous backend stopped can apply all migrations in one startup.

Add future changes as the next `V<number>__<description>.sql` under [db/migration](backend/src/main/resources/db/migration). Use a new version for corrections to applied migrations. To inspect the migration history, run this query on the Kapinda database.

```sql
SELECT version, description, type, checksum, installed_on, success
FROM flyway_schema_history
ORDER BY installed_rank;
```

## Ordering

New orders require a customer name (up to 100 characters), including guest checkout. The checkout name is saved on each order. Existing orders retain the account-name fallback. New orders are blocked daily from 04:00 through 15:59:59 in Africa/Cairo and reopen at 16:00. The backend enforces the schedule, and the customer screens show the notice in Arabic and English. Browsing and existing order updates remain available.

## Debug logging

- **Backend** — set `KAPINDA_METHOD_LOG_LEVEL=DEBUG` in `backend/.env` locally or in the Render service environment, then restart the backend. The default level is `INFO`. Tracing covers public Spring controller and service methods called through their Spring proxies. It records parameter names and types, return types or HTTP status, elapsed time, and exception types.
- **Web** — run `npm run dev -- --mode debug` in `web`. Browser diagnostics appear at the Debug or Verbose console level and are mirrored to the Vite terminal. API diagnostics include the HTTP verb, request shape, response status and shape, and elapsed time.

Diagnostics use metadata to keep credentials, OTPs, customer data, and request and response bodies out of the logs.

## Checks

Backend: mvn test. Web: npm test and npm run build.

See web/README.md and docs/api-contract.md for details.
