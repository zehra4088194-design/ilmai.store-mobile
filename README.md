# IlmAI Store

An Expo / React Native app for the live IlmAI Store. The mobile project lives in this repository. The separate Next.js app owns authentication, stock, pricing, discounts, checkout, fulfilment and order authorisation.

## Build an Android APK on Windows

Extract the complete ZIP, then double-click **Build-Store.cmd**. Keep the mobile folder next to the launcher. Windows 10/11 x64 with Windows PowerShell, internet access and an Expo account are required. The launcher stages only the bundled mobile source in AppData and downloads a portable Node runtime. The web project stays on your PC. It checks the Node archive against the published SHA-256 checksum, runs npm ci, type checking and tests, and opens Expo browser login when needed. Use your own Expo account. The launcher links or creates the personal ilmai-store-mobile project, uses EAS managed signing and waits for an internal APK build. The APK is saved in your Downloads folder. Each new cloud build uses your Expo account's quota. It does not submit to an app store.

Keep the window open while waiting in the EAS queue. Once the launcher prints an Expo build ID it remembers it on this PC. Reopen the same launcher to resume checking the build or retry the download. A verified APK in Downloads is reused. If upload stopped before a build ID appeared, check your Expo dashboard before trying again to avoid wasting quota. Keep using the same Expo owner, project and Android signing key for updates. Do not commit credentials or Expo session files.

## Features

- Native home, search, sorting, category filters, pagination, product variants, wishlist controls, basket editing, account and order previews.
- Store pages handle order details, returns, checkout with Turnstile, email login and signup, role selection, notes, seller and shopkeeper tools. Tap Done to return and refresh native data.
- Google opens in the system browser. The app checks the return scheme and state. Store cookies hold the PKCE verifier and session. The mobile API never returns access or refresh tokens. Guest cart merge runs after Google sign-in.
- The APK uses the real Store. Placing an order can create a real order. Existing COD, supplier approval and payment restrictions apply.

## Deployment and verification

Deploy the web storefront including ilmai-store PRs 23 and 24 before using the APK. The existing Supabase Google provider and the Store OAuth callback at https://ilmai.store/auth/callback must accept the next query parameter. The Google OAuth client continues to use the Supabase callback. No new mobile secrets are required. The mobile scheme is ilmaistore://auth/finish and uses an installed native build. Expo Go cannot own this return scheme.

Install only one variant at a time. The separately signed ARM64 preview and the Expo APK both register the same login return scheme. Remove the preview before installing the Expo APK. Check a physical phone for sign-in, cancellation, logout, restart, guest basket merge, account switching, seller approval state, checkout verification, downloads and returning to the app after Google. Use an internal test account and avoid live orders while testing.

## Development

Use a supported Node 24 LTS runtime. Run npm ci, npm test, npm run typecheck, then npx expo export --platform android --platform ios or a native build. For a local development build use npm run android with Android Studio, or npm run ios with Xcode on a Mac. For Apple distribution use the production EAS profile with your own Apple Developer credentials and signing. App IDs use store.ilmai.mobile. Only the Android internal build is automated by the launcher.

Run Build-Store.cmd --check for a setup check without submitting a build. Regenerate the batch file using node scripts/release-launcher.cjs if the launcher code changes. The build cache key includes the Expo owner, project and hash of the mobile files.

Use Account for global shopping, print orders and seller tools. The matching web release enables the verified admin shortcuts. Each privileged action still requires its server-side role check.
