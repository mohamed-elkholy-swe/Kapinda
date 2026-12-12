# Kapinda: customer experience plan

Status: Citrus selected. Latest implementation and account-identity decisions are documented in ../../docs/CUSTOMER-EXPERIENCE.md. This earlier roadmap remains for the later map, pricing, bilingual-data, offers and account features.

## Experience agreed from the request

- Visitors can browse restaurants, categories, menus and offers without signing in. Proposed: they can build a basket; placing an order requires verified login.
- One phone-number entry point handles both WhatsApp registration and returning WhatsApp customers; Google remains a separate login/account. Send a WhatsApp OTP; after successful server verification, load the linked account or create a customer account. Keep the basket through login. Persistent sessions avoid requesting a new code on every visit.
- Google and WhatsApp must remain separate accounts, including when a Google profile saves the same contact phone. No account merging, linking, or history transfer. Existing users retain data by returning through the same login method.
- Ask for location only after a user chooses Use my location. Browsing does not require permission. Offer manual map selection and address search after refusal or timeout. Ask the user to confirm the pin and enter building, floor and landmark.
- Save addresses to the authenticated account, with coordinates, label and access instructions; support editing, default selection and removal. A new or changed destination needs a fresh delivery quote.
- Header: Kapinda logo, orders, notifications, theme and language controls; delivery-address selector beneath. Mobile bottom navigation: Home, Search, Cart, Account. Home: offers carousel, categories and vertically scrolling restaurants.
- Account: editable name, curated avatar selection, order history, favorites, saved locations, sign-out and account deletion. Avatar selection should persist on the server across devices. Suggested locally bundled illustrations: fox, panda, cat, bear, rabbit, owl, sunflower and rocket. Emoji in the prototype are placeholders for consistent final SVG artwork.
- Arabic/English and light/dark throughout, including dialogs, errors, empty states, validation and permission explanations. Persist preferences; respect RTL layout and test Arabic truncation.

## What the current code establishes

- React/TypeScript/Vite frontend and a Spring Boot API using Firebase authentication.
- Public restaurant endpoints; protected account and order routes; email verification gate for password accounts.
- Existing Google/email sign-in, profiles and account-scoped orders. There is no WhatsApp OTP integration in the reviewed login flow.
- AccountEntity has a Firebase UID, non-null email, editable phone, role and status. Phone-only login needs schema/service changes; a verified-phone identity must be distinct from a contact phone. Audit email uniqueness and blank-email behavior before implementation.
- RestaurantDetails already contains latitude and longitude. Restaurant and MenuItem types mostly expose single name/description fields. Menu categories have partial bilingual definitions.
- Existing favorites are browser-local in HomeBrowse; avatars are browser-generated. Both need account-backed persistence for the requested cross-device experience.

## Authentication design

Recommended architecture to evaluate: WhatsApp OTP provider -> Spring Boot verification endpoints -> Firebase Admin custom token for the WhatsApp-specific UID -> Firebase client signInWithCustomToken -> existing protected API.

Provider choices: managed Twilio Verify WhatsApp for quicker OTP lifecycle integration, or Meta Cloud API authentication templates for more direct control with application-managed verification. Do not use consumer WhatsApp automation.

Twilio requires a business WhatsApp sender. Firebase built-in phone sign-in uses SMS rather than WhatsApp; custom authentication keeps the existing Firebase integration. Cost and provider selection remain open, with Egypt-specific rates and onboarding checked before committing.

Implementation requirements: normalize Egyptian numbers to E.164; unique verified-phone ownership; short-lived single-use challenge bound to a number and purpose; resend cooldown, attempt limits and rate limits; spend controls; generic responses that do not expose whether an account exists; server-side provider verification; no tokens or OTPs in logs. Never allow customer login to grant staff roles. Keep existing staff/admin access working during migration.

API contracts: POST /api/auth/whatsapp/start and POST /api/auth/whatsapp/verify. No account-link endpoint: the same contact phone on Google does not link accounts.

Open question: WhatsApp only, or explicit SMS recovery/fallback? Users without access to WhatsApp otherwise cannot log in. Recovery and changing a verified number need a policy.

## Maps and delivery quotes

Recommended initial candidate: Google Maps for pin selection/address search and Routes API for road distance, subject to billing and testing local village coverage. Alternatives can be evaluated before a paid provider commitment. Device GPS is a browser/native permission feature, not the Google Geolocation API.

Calculate road-route distance on the server from verified restaurant coordinates to the confirmed customer destination. Straight-line distance is not a sound delivery charge basis around canals, bridges and village roads. Validate service coverage and routability. On failure, show an unavailable quote or a controlled manual-review option; never silently quote zero.

Store server-owned quote ID, destination, restaurant set, road distance, fee, pricing-policy version and expiry; validate at order placement and snapshot accepted values. Requote after basket or address changes. Keep routing secrets on the backend and restrict browser map keys appropriately.

Fees deliberately undecided. Before recommending EGP prices, research comparable local delivery charges and gather courier pay, fuel, typical trips, waiting time, village coverage and minimum margin. Compare a base fee plus additional road km against distance bands. Multiple-restaurant baskets need an explicit policy: one restaurant per checkout for the first release, or priced multi-stop routing. Ask before changing current mixed-restaurant behavior.

## Bilingual data and offers

Add nameAr/nameEn and descriptionAr/descriptionEn to restaurants and products, bilingual category labels and applicable address/offer content. Inventory and translate existing records; do not invent restaurant/product translations or claim all current data is bilingual. Preserve old API fields during migration. Search both languages. Require both languages for newly published content and report missing translations in admin tools; legacy fallback is temporary and visible to staff.

Offers need real admin-managed records: bilingual title/body, artwork, restaurant/product scope, schedule, eligibility, discount type/value and limits. Backend validates campaign eligibility and prices. Do not hard-code fake discounts into the live homepage.

## Account deletion

Require recent authentication/re-verification, explain consequences, handle active orders, revoke tokens and notification registrations, remove profile/favorites/addresses and delete or disable the authentication identity. Define required order/accounting record retention and anonymization before claiming all transaction records are deleted. Include web and mobile entry points; confirm store requirements before release.

## Implementation sequence

1. Choose visual direction and settle basket/login, account migration and multi-restaurant policy.
2. Build bilingual schema/admin editing and migrate content; add theme/language preferences.
3. Implement separate WhatsApp identity and provider integration; preserve Google identities independently.
4. Add account-backed avatar, favorites, saved addresses and deletion flow.
5. Integrate map selection, service coverage and server road-distance quotes; approve pricing separately.
6. Apply approved header/home/offers/navigation design against real APIs.
7. Verify anonymous checkout rejection server-side; returning-account history; fresh-account emptiness; expired/replayed OTPs; cross-provider isolation; location denial; quote tampering/expiry; multi-restaurant behavior; Arabic/English and dark/light; deletion and roles.
8. Resume Android/iOS packaging only after these web flows stabilize.

## Prototype

Open index.html in this folder in a browser. All code, CSS and illustrative data are local and editable. Choose Garden, Citrus or Studio; switch Arabic/English and light/dark. The demo OTP is 123456 and sends nothing. It uses browser-local demo accounts; order history is explicitly illustrative, not real history. The location drawing is schematic, not a real map or routing engine. GPS is requested only after clicking the explicit button and may be unavailable for local-file browser contexts. Download my design choice exports only design/theme/language/comments, without phone or location data.

## Primary sources reviewed

- https://www.twilio.com/docs/verify/whatsapp
- https://www.twilio.com/en-us/verify/pricing
- https://firebase.google.com/docs/auth/admin/create-custom-tokens
- https://firebase.google.com/docs/auth/web/phone-auth
- https://developers.google.com/maps/documentation/routes/compute_route_directions
- https://developers.google.com/maps/billing-and-pricing/overview
