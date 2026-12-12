# Citrus customer experience

## Account identity: explicit product decision

Google and mobile-number are **different accounts**, even for the same person. A phone saved in a Google profile is only contact information. It never links, discovers, merges, or transfers ownership to a mobile-number account. Existing Google/email UIDs and orders remain unchanged.

mobile-number login normalizes Egyptian mobile numbers to E.164 and uses a deterministic, namespaced Firebase custom-auth UID. It does not register the number as a Firebase phone-provider credential, use profile-phone lookup, or attach an email to that identity. Returning mobile-number sign-ins resolve to the same UID; a first sign-in creates a customer account with no orders. Staff/admin permissions are not copied from a different login method. Favorites are stored per UID on the backend; profile contact numbers may repeat across different accounts.

The login dialog offers mobile-number and Google. Email/password has been removed from the dialog and protected APIs reject tokens from any other login provider. Before production rollout, ensure all staff have Google access or explicitly migrate their permissions to a verified mobile-number account. Existing password-only accounts are not deleted or automatically transferred. Disable the Email/Password provider in Firebase Console after verifying the migration. Browsing and basket building are public; order placement and personal data remain protected. No account-linking flow is planned.

## SMS OTP activation (ZADX)

Set these values in the backend environment. Use the API base URL issued by ZADX. Firebase Admin must also be configured.

```dotenv
PHONE_LOGIN_ENABLED=true
PHONE_LOGIN_HOURLY_LIMIT=100
PHONE_OTP_SECRET=
ZADX_BASE_URL=
ZADX_API_KEY=
ZADX_API_SECRET=
```

Keep the existing OTP secret when migrating. Set the same variables on Render for production. Keep all credentials on the backend. A queued response confirms submission. Verify delivery and login with a number you own before rollout.

- GET `/api/auth/phone/status`: availability only.
- POST `/api/auth/phone/start`: `{phone, language: "ar" | "en"}`; returns `{challengeId, expiresIn, retryAfter}`.
- POST `/api/auth/phone/verify`: `{challengeId, phone, code}`; returns a Firebase custom token after backend OTP verification; client signs in with `signInWithCustomToken`.

Each database-backed challenge is bound to the normalized phone, expires after ten minutes, has five attempts and is consumed after success. Starts have a 60-second per-phone cooldown, five sends per hour per phone and a configurable global hourly cap. Provider failures count against the send budget. No raw OTP or authentication token is stored in the challenge table or diagnostics. The database uses serializable transactions for budget counts and row locks when consuming challenges. Set platform/provider abuse controls before opening this paid endpoint publicly. Challenge metadata retention/cleanup can be scheduled operationally.

## Theme contrast

Citrus is the selected visual direction. Both themes use explicit foreground/background pairs for headings, descriptions, form labels and values, placeholders, readonly fields, buttons, tabs, notices, order states, reviews, account panels, admin tables and the footer. The 22 shared light/dark text/surface pairs were checked to exceed a 4.5:1 contrast ratio. These palette checks do not constitute a complete accessibility audit of all rendered content.

## Restaurant browsing and reviews

- Citrus orange theme, persistent light/dark and Arabic/English preferences; RTL is supported.
- Home restaurant rows contain a logo using `object-fit: contain`, name, optional description and rating. No invented description or category substitute is inserted when the description is absent. Existing image URLs are used as the logo; upload an actual logo through restaurant editing if the current image is a food photograph.
- Clicking the row opens the complete restaurant screen. The existing compact restaurant information and dish layout remain.
- Menu categories form a sticky, single-line horizontal strip. Clicking scrolls to a section while retaining the complete menu. Scrolling updates selection and moves an offscreen selected tab into view. Menu search still filters dishes.
- Ratings open `#restaurant=<id>&page=reviews`, with existing review data and rating form, and a return button. Restaurant ID is preserved in browser history and direct links.
- Favorite controls live on the restaurant screen, leaving home cards minimal. The home favorites tab reads the signed-in user's saved favorites from the API. Old unowned browser-local favorites are not attributed to another account.

## Product options

Both Admin and the assigned restaurant workspace expose Add option in product editing. Each group has a stable ID, Arabic/English names, an input type, a required flag and, for multiple selection, minimum/maximum counts.

- `single`: radio choices; size Small/Medium/Large is the typical example.
- `multiple`: checkbox choices, such as cheese and sauce.
- `text`: up to 300 characters of customer input.

Each named choice has Arabic/English labels and an optional non-negative extra price in whole EGP. Choice prices are added to the base product price. There are at most 20 groups per product and 30 choices per group. Other widget types, reusable option libraries and stock-by-variant are not included in this change.

Customers configure products in their details dialog. Missing required options are rejected. Cart lines distinguish configurations; identical configurations increase their own quantity. The API receives only group/choice IDs and text, not trusted prices. The backend validates the current catalog, calculates the unit price, and stores bilingual selection labels and customer text on each order item. Historical orders retain their selection descriptions after catalog edits. Customer, admin and restaurant order details display the saved selections.

The menu API adds an optional `options` array. Omitting it when updating an existing product preserves options; sending `[]` removes them. Existing products without options continue to work. Price changes and option removal can require customers to update a basket; the server is always authoritative.

## Order notes

Checkout accepts an optional 1,000-character notes field. The API validates and saves it, and customer/staff order details display it. Kitchen staff see the shared order note as well as their own item selections; customers should put product-specific instructions in that product's text option. The unclaimed courier queue retains its existing customer-contact redaction and does not expose notes.

## Release and verification

Deploy/restart the backend before serving the new frontend. Hibernate's existing `ddl-auto=update` configuration adds `product_options` to menu items, `selected_options` to order items, `customer_notes` to orders, `restaurant_description` to restaurants, `account_favorites`, and `whatsapp_login_challenges`. Existing rows remain compatible; take the usual database backup before a production schema update. No live database was changed during local implementation/tests.

Run `mvn test` in backend, and `npm test` plus `npm run build` in web. Review Google authentication with the real deployed Firebase authorized domain. Validate real SMS delivery and returning-account isolation after configuring a sender. Local UI verification uses fictional data, without submitting real orders or live OTPs.

Distance-based pricing, real map/saved-location integration, full bilingual migration of existing restaurant/product content, managed offer campaigns and production account deletion remain separate phases from the preceding roadmap. This change does not alter delivery pricing or claim existing catalog translations are complete.

References: https://sms.zadx.net/docs.php and https://firebase.google.com/docs/auth/admin/create-custom-tokens
