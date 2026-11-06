# HomeServ Play Console handoff

## App identity

- App name: HomeServ
- Package: in.homeserv.app (preserve for updates)
- Current version: 1.11, code 12; confirm code 12 is higher than every previous upload.
- Android minimum API 24, target/compile API 36.
- Website: https://home-serv.in
- Privacy policy: https://home-serv.in/privacy
- Account deletion: https://home-serv.in/delete-account
- Support: admin@home-serv.in
- Captain registration is intended for ages 18+; this is not a declaration of the customer audience.

The public policy and deletion pages are static and need no login or API connection. Deploy the website and verify both public URLs before entering them in Play Console. The web container uses `serve dist --config serve.json` with explicit policy-page rewrites before the React fallback. Do not use `serve -s`: its catch-all rewrite can hide the policy pages.

## Release build

Requires Node 24, a complete Java 21 JDK and Android SDK 36. From the repository root:

```sh
VITE_API_URL=https://api.home-serv.in/api VITE_APP_MODE=customer npm run android:release
```

Output: android/app/build/outputs/bundle/release/app-release.aab.

**The current checkout has no signing files. Gradle can build an unsigned AAB successfully; success alone does not make it uploadable.** Restore the existing upload keystore and android/app/keystore.properties securely (both ignored). Properties: storeFile (relative to android/app), storePassword, keyAlias, keyPassword. Never commit signing files or paste passwords into chat. If this is an existing Play app, verify the key matches the upload certificate in Play Console. Do not generate a replacement key blindly.

After building, run `jarsigner -verify -verbose -certs android/app/build/outputs/bundle/release/app-release.aab`. Confirm it is signed, compare the certificate to Play Console, and validate through an Internal testing upload. No upload or publication has been performed by this preparation.

## Listing text

Name: HomeServ

Short description: Find local service professionals and contact them by phone or WhatsApp.

Full description:

HomeServ helps you discover local service professionals for home repairs, cleaning, driving, beauty services and more. Browse by city and category, view professional profiles and reviews, and contact a professional directly by phone or WhatsApp. Save favorites on your device for quick access.

Service professionals aged 18 or over can register as Captains and manage their profiles, services and availability. HomeServ is a services directory. Customers and professionals arrange services directly; the app does not process bookings or payments.

## Store assets and declarations

Provide a 512x512 store icon, 1024x500 feature graphic and at least two genuine phone screenshots. Existing Android launcher resources do not constitute a complete store listing asset set. Do not use fabricated screenshots as evidence of app behavior.

Complete content rating, ads declaration, app access, target audience, distribution countries and pricing. Decide the customer audience separately from the Captain age restriction. If reviewers need login, supply working review access instructions through Play Console, never real user credentials. Follow the testing requirements shown for your developer account.

Data Safety must reflect production behavior. Review names, phone numbers, profile images, bios, reviews, verification documents/references, optional location lookup, authentication records, and profile-view/contact-click counts. UI Avatars receives a Captain's name for default avatars; external image services receive image requests. WhatsApp verification uses Meta when configured. Do not copy a generic “contact info only” declaration or claim encryption/retention/sharing behavior without verifying deployment.

## Outstanding checks before submission

- Securely restore and verify the existing upload key; produce and verify a signed AAB.
- Publish both public pages and ensure the support mailbox is monitored.
- Operate the manual deletion process: verify ownership, remove the requested account and associated personal information, and confirm completion within 30 days. The app now provides authenticated immediate deletion with a Yes/No confirmation and server-side session revocation. The public email process remains available for users unable to sign in. Deploy the backend and frontend together; existing locally remembered logins need a fresh sign-in to obtain a server session. New reviews carry a private customer ID so customer deletion can anonymize them and remove their text; older reviews lack this ID and need manual identification. Anonymous ratings remain. Define actual backup/log retention periods before making specific claims or completing related declarations.
- Confirm production API availability, CORS for the Capacitor origin, and real OTP delivery. The server returns mockOtp when WhatsApp credentials are absent; production credentials and behavior have not been verified.
- Test on a physical Android device: signup, PIN login/reset, category/city browsing, optional location with permission allowed and denied, reviews, phone/WhatsApp actions, account-deletion request, offline behavior, Back navigation and local favorites.
- Confirm the 18+ Captain requirement in onboarding. Policy wording alone is not an age-verification mechanism.
- Upload to Internal testing; inspect Play bundle validation and pre-launch reports before requesting production access.

## Account deletion deployment notes

Customer and Captain sign-in, signup and PIN-reset responses now include a session token. Captain signup returns `{ captain, sessionToken }`. Clients must store the matching role's token and send it as `Authorization: Bearer ...` on `/api/auth/session`, `DELETE /api/auth/account`, `/api/auth/signout`, private Captain edits, and review submissions. Reviews use the authenticated customer's name and ID, not an arbitrary supplied identity. Update API consumers with the new release.

Tokens expire after 30 days and only SHA-256 token hashes are stored server-side. Existing remembered profiles without a valid session are not restored. Session checks run on startup, focus, reconnect, visibility changes, and every 15 seconds while active. Revocation is enforced by the API immediately; a disconnected device cannot have its local screen remotely cleared until it reconnects. Older installed app binaries need an update to participate in these checks.

Deletion first marks an account unavailable, cleans up associated data, deletes the account and revokes every session for that role/account. Cleanup failures return an error and can be retried with the same session. Customer and Captain accounts are separate, even if they use the same phone number. Database records store verification-document references, not the external file contents; verify deletion of externally hosted documents through their storage provider as part of privacy operations.

## Upload this Android update

The updated Android release is version 1.11, versionCode 12. The current test artifacts are `/workspace/homeserv-artifacts/HomeServ-1.11-test.apk` (debug-signed, test banners enabled) and `/workspace/homeserv-artifacts/HomeServ-1.11-unsigned.aab` (unsigned, ads off). Confirm 12 is higher than every version code already uploaded; otherwise increase it before rebuilding. The package remains in.homeserv.app. All shared React features, including confirmed account deletion and cross-device session revocation, are packaged by Capacitor. Deploy the matching API before distributing this Android update.

1. In Play Console, complete your personal developer identity/contact/device verification and the production-access requirements displayed for your account. A personal developer account may monetize. The US$25 registration payment is separate from ads or in-app purchase configuration; you do not need to create another developer account just because the app was initially free or non-monetized.
2. Restore your existing upload keystore securely. In Android Studio, open android/, choose Build → Generate Signed App Bundle / APK → Android App Bundle, and select the correct existing upload key. Alternatively use the ignored android/app/keystore.properties referenced by Gradle and run the release command. If this is the first release and you genuinely have no existing key, create and securely back up an upload key through Android Studio and enroll in Play App Signing. For an existing app, compare the upload certificate in Console rather than inventing a new key.
3. Build with the production HTTPS API and public/customer mode. Do not copy .env.example unchanged: its admin setting is for the admin build. The signed bundle must be built with VITE_APP_MODE=customer.
4. In Play Console, create/select HomeServ, choose Free, and upload the signed .aab under Internal testing → Create release (menu wording may vary). Upload the .aab, not app-debug.apk. Let Play validate it, add release notes, add internal testers and share the opt-in link. Install through Play to test the actual distributed build.
5. Finish Store listing (name, descriptions, support email, 512×512 icon, 1024×500 feature graphic, genuine screenshots). Set privacy URL https://home-serv.in/privacy and account-deletion URL https://home-serv.in/delete-account; verify both work publicly. Complete App access, content rating, target audience, ads, Data Safety, and any Advertising ID declaration shown for the merged manifest. Provide a review account in Console if needed.
6. Run the required closed test and apply for production access if Console requires it. New personal accounts can have additional testing requirements; follow the exact tester count and continuous duration shown in your account. Complete the pre-launch checks before submitting a production release for review.

Suggested release notes: Added privacy information, account deletion with confirmation, and secure session revocation across devices. Improved Android policy-page links. Prepared optional non-blocking banner advertising.

### Banner advertising and monetization

This code uses only a bottom banner, no interstitial, rewarded, app-open or full-screen ads. A banner does not block users for 3–5 seconds. It stays in its reserved strip while the signed-in customer directory is visible. Do not implement a 3-second refresh or hide/click an ad automatically to manufacture short impressions; let the SDK manage approved refresh behavior.

Banner integration uses @capacitor-community/admob 8.3.0. Ads are OFF by default. A test APK can be built with VITE_ADMOB_ENABLED=true and VITE_ADMOB_TEST_MODE=true; it uses Google's demo banner ID. HomeServ's Android app ID is now the Gradle default; test mode still selects Google's demo banner unit. Test ads do not earn money. An actual native test device, working AdMob UMP setup and network access are needed to validate consent and rendering. No real ad impression or revenue has been verified here.

Before requesting ads, the app requests Google's UMP consent information and shows a consent form when required. It initializes ads only if canRequestAds is true. If consent/network setup fails, the app continues without a banner. Account settings include Ad privacy choices. The banner is hidden while dialogs/sheets or form fields are active and when the app is backgrounded. Layout reserves 50dp for the banner plus a 16dp separation buffer and raises bottom navigation. Physical-device checks must confirm safe-area, keyboard, rotation and modal behavior.

To turn on revenue:

1. Register at https://admob.google.com using your Google account. Complete payment profile, identity/address, bank and tax requirements shown for your region. A personal Play account does not prevent AdMob earnings.
2. Add an Android app for HomeServ, package in.homeserv.app. If it is not published yet, select the option indicating it is not listed in a supported app store. Link the Play listing when available. Create a Banner ad unit. Record the PUBLIC app ID (ca-app-pub-…~…) and banner ID (ca-app-pub-…/…). These are identifiers, not passwords.
3. Configure Privacy & messaging in AdMob (including applicable consent messages), decide the actual customer target audience, and apply any child-directed/under-age settings required for that audience. The Captain 18+ rule alone does not establish the age of all customers. Review SDK disclosures, the privacy policy and Play Data Safety before enabling live advertising.
4. Set the real app ID through ORG_GRADLE_PROJECT_ADMOB_APP_ID or local Gradle property ADMOB_APP_ID. For the web asset build set VITE_ADMOB_ENABLED=true, VITE_ADMOB_TEST_MODE=false and VITE_ADMOB_BANNER_ID to the real banner unit. Rebuild and sign a new version. Never pair a live banner unit with the Google demo app ID. Keep test mode for development and test devices; never click your own live ads.
5. Set the Play Contains ads declaration accurately for the distributed build. The advertising SDK may merge the Advertising ID permission even when the feature is off: inspect the merged release manifest and complete the related Console declaration. Adding ads later is allowed; update declarations before releasing that version.
6. Add a developer website in the Play listing. Publish app-ads.txt at https://home-serv.in/app-ads.txt using the EXACT publisher record supplied by your AdMob account. The repository now includes public/app-ads.txt for publisher pub-6834916350431747; deploy the website and compare its line against the record shown in your AdMob account. Complete AdMob app verification/readiness checks; availability of ads/revenue is not guaranteed simply by installing an SDK.

A free app can earn from ads. If you published it as Free, do not assume you can later change the same package to a paid download; use supported monetization options such as ads or appropriately implemented in-app purchases. Digital subscriptions or paid in-app features may require Google Play Billing. They are not implemented in this release.

References:
- Play Console help: https://support.google.com/googleplay/android-developer/
- Personal-account testing: https://support.google.com/googleplay/android-developer/answer/14151465
- Android bundle uploads: https://developer.android.com/studio/publish/upload-bundle
- AdMob Android banners: https://developers.google.com/admob/android/banner
- AdMob consent: https://developers.google.com/admob/android/privacy
- AdMob app-ads.txt: https://support.google.com/admob/answer/9363762

## Download the test APK from GitHub

The cloud workspace file viewer may not provide a Download button. Use the repository's **Actions → Download Android test APK** workflow instead. It runs when the workflow is first added to main, and can be rerun with **Run workflow**. After a successful run, scroll to **Artifacts** and download **HomeServ-Android-test-APK** while signed in to GitHub. Extract the downloaded ZIP and transfer app-debug.apk to your Android phone. This is a debug-signed test build with Google test ads; it is not a Play Store release. Artifacts expire after 14 days; rerun the workflow for a new copy. The matching production API must be deployed before testing.


## Configured HomeServ AdMob identifiers

- Android app ID: `ca-app-pub-6834916350431747~8837379629`
- Banner ad unit: `ca-app-pub-6834916350431747/1992769672`
- Publisher: `pub-6834916350431747`

These are public identifiers, not credentials. The Android manifest uses the actual HomeServ app ID. Test mode remains the default and always chooses Google's demo banner, even though the live banner ID is configured. GitHub's Download Android test APK workflow explicitly enables test mode. Real ad requests require VITE_ADMOB_ENABLED=true and VITE_ADMOB_TEST_MODE=false at build time, completion of consent setup, and any required AdMob app/Play review. Web builds do not request AdMob ads.

Deploy the website so https://home-serv.in/app-ads.txt serves the single Google publisher record as plain text. Check the record against AdMob's app-ads.txt instructions and use its verification action after the app's developer website/store association is configured. Saving these files does not itself verify the app in AdMob, activate live ads, or create earnings.
