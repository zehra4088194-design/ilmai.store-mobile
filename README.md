# ilmAI Store for Android

This Expo project targets Google Play. Its production profile builds an Android App Bundle signed with an Expo-managed upload keystore. The application ID is `store.ilmai.mobile` and the Expo project slug is `ilmai-store-mobile`.

## Windows

1. Extract the entire archive. Double-click **Build-Store.cmd** on 64-bit Windows 10 or 11.
2. When prompted, sign in to the Expo account that owns the app. If the CLI already has a session it uses that account. To select a specific Expo organisation set the `owner` field under `expo` in app.json.
3. Leave the window open. The launcher checks the project and uses the production build profile. When the build is ready, it verifies the signed bundle and selects the new .aab in Downloads.

After the launcher saves the build ID, reopening it resumes the build or download. A cached file with the original checksum is reused. If a build was submitted before the ID could be saved, check Expo before trying again. New EAS builds use your Expo quota. This script does not submit anything to Play Console.

## Signing and updates

Expo can create an upload keystore on the first build. For an existing Play listing, first ensure the correct Expo project has the existing upload keystore. Set the Windows environment variable `ILMAI_EXISTING_KEY_ONLY=1` to require already configured credentials. Compare the upload certificate SHA-256 shown at completion with the upload certificate in Play Console. Keep the same account, project, package and key for updates. If there are earlier Play uploads outside EAS, sync the remote version code before starting a new build.

The launcher downloads a portable, checksum-checked Node runtime and uses npm ci. Its staged upload includes only the Android project files. Private web keys and Expo credentials do not belong in the app. The Windows verifier uses SignedCms to check the JAR signature, then verifies the manifest and signed entries. It does not prove that the signer matches a particular Play listing.

## Development

Use Node 24 LTS. Run npm ci, npm run typecheck, npm test and npm run export:android. Run Build-Store.cmd --check to test Windows setup up to login detection. The production build command is `eas build --platform android --profile production`. Run the launcher or the CLI once, not both for the same release.

## Store connection

The app uses the real ilmai.store website. Home, search, products, basket and account shortcuts use the same store data. Checkout, seller tools, international shopping and account forms use hosted pages. The Google callback uses https://ilmai.store/auth/callback and returns through ilmaistore://auth/finish. Remove any old preview app that registers the same scheme before testing. For device testing of an AAB, use a Google Play internal test track. Avoid placing real orders while testing.
