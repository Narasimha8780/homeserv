# HomeServ Play Console handoff

## App identity

- App name: HomeServ
- Package: in.homeserv.app (preserve for updates)
- Current version: 1.10, code 11; confirm code 11 has not already been uploaded.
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
