# Admin Google login

The admin application requires Google Sign-In and the API allows only the verified Google identity `admin@home-serv.in`. Email forwarding can remain with your existing provider; Google Workspace, a paid mailbox, and a new database are not required. Google Sign-In itself has no separate charge. Existing hosting charges still apply.

## One-time Google configuration

1. Create a Google Account **using your existing email address** `admin@home-serv.in`. Receive Google's verification message through your forwarding destination. An email alias alone is not a Google identity. Enable two-step verification or a passkey.
2. In your Google Cloud project, configure Google Auth Platform branding, audience, and contact details. For an external app in Testing, add `admin@home-serv.in` as a test user. Follow any publishing requirements shown by Google; no sensitive API scopes are needed for this sign-in.
3. Create an OAuth client of type **Web application**. Add `https://admin.home-serv.in` as an authorized JavaScript origin. For local testing, also add the exact development origin, e.g. `http://localhost:5173`. These are origins, without paths. This implementation uses the Google Identity Services button callback, not a redirect callback.
4. Copy the **client ID**, not the client secret. Configure the same ID on both sides:
   - Admin frontend build: `VITE_GOOGLE_ADMIN_CLIENT_ID`.
   - API runtime: `GOOGLE_ADMIN_CLIENT_ID`.
5. Include `https://admin.home-serv.in` in the API's existing `CORS_ORIGIN` list while preserving the public website origins.

The OAuth client ID is public configuration. Do not put OAuth client secrets, Google passwords, or forwarding-mailbox passwords in frontend environment variables.

## Local development

Use `.env.example` and `server/.env.example` as templates. For the public frontend, omit `VITE_APP_MODE=admin`. Start the backend and Vite normally. A missing client ID shows a configuration message; backend admin access fails closed with 503. There is no development authentication bypass.

## Deployment

Keep the existing admin DNS, HTTPS certificate, and Cloud Run service. Both Cloud Build configs now default `_GOOGLE_ADMIN_CLIENT_ID` to the supplied public client ID `572747548412-6jaar34khkd1tjckr6eqobvcovar22mv.apps.googleusercontent.com`. `cloudbuild-admin.yaml` passes it through Docker to Vite, and `server/cloudbuild-api.yaml` sets `GOOGLE_ADMIN_CLIENT_ID` on the API using `--update-env-vars`, preserving other runtime variables. Existing trigger substitution overrides take precedence: remove any blank/outdated override or set it to this same ID in both triggers. Deploy the matching frontend as well: admin actions now use `/api/admin/*`.

The existing admin Cloud Build config retains its private/IAP-oriented deployment settings. It **does not automatically change IAM access**. Choose the entry-point configuration explicitly:

- **Existing IAP setup:** keep it. Restrict IAP's human access grants to `admin@home-serv.in`, including inherited/group access. Preserve IAP's service-account invocation permission. The in-app Google login provides the token used by the separate public API; IAP cookies alone do not authenticate that API.
- **Standard Google login without IAP:** the static admin frontend must be publicly reachable through the intended domain. Configure its Cloud Run invocation permission accordingly and retain the load-balancer ingress restriction if using that architecture. Visitors can load the sign-in screen, but cannot mount the dashboard or perform admin operations without authorized Google identity. The repository intentionally does not make this infrastructure change automatically.

No cloud resources or live IAM policies are changed by these code changes.

## Authorization and lifecycle

- Google Identity Services returns a signed ID token. The backend uses `google-auth-library` to validate its signature, audience, issuer, and expiry. It additionally requires a subject and verified email exactly matching `admin@home-serv.in` (case-insensitive).
- Tokens are held in memory, never browser local storage. Reloading the page requires sign-in again. Sign-out and token expiry unmount the dashboard and clear its state. A Google ID token remains valid until expiry; local sign-out does not revoke a previously copied token or sign out other devices.
- The authenticated admin API uses bearer tokens, not client-supplied email fields or unsigned IAP/email headers. Existing category creation/toggle and city-toggle URLs also require admin authentication.
- Captain verification moved to `/api/admin/captains/:id/verification`. Public profile updates reject verification, rating, and review-total fields. Self-service city creation, public browsing, captain signup, and service definitions remain unchanged.
- This change does not introduce account-owner sessions for the existing customer/captain APIs. Those pre-existing authentication flows require a separate review if stronger owner authorization is needed.

## Verification

Run `node --test server/test/adminAuth.test.js` plus `npm run build` and `VITE_APP_MODE=admin npm run build`. Automated backend tests use locally signed RSA tokens and verify invalid signatures, other audiences/issuers, expiry, unverified/other emails, direct legacy-route bypasses, and valid authorized changes. Real Google login additionally requires the OAuth configuration above and a live check with both the allowed account and a different account.

## Troubleshooting Google sign-in

The sign-in page distinguishes a client-ID mismatch from an unavailable Google verification service. Failed verification produces a structured Cloud Run log with event `admin_google_verification_failed`, a safe reason code, a reference, and the configured public client ID. No raw Google exception, JWT, or bearer token is logged. In Cloud Run's API service logs, search for `admin_google_verification_failed`.

- `GOOGLE_CLIENT_MISMATCH`: compare the **deployed admin build** client ID with the API's `GOOGLE_ADMIN_CLIENT_ID`. Check both trigger overrides. Changing an admin Cloud Run runtime variable does not rebuild Vite assets. Rebuild/redeploy the admin frontend, then refresh the page.
- `GOOGLE_KEYS_UNAVAILABLE`: the API cannot retrieve Google's verification certificates. Check DNS and outbound HTTPS to `www.googleapis.com`. If Cloud Run sends all traffic through a VPC, verify the VPC provides appropriate internet egress; the documented setup uses `private-ranges-only` for its private MongoDB connection. Do not disable signature verification or add unplanned network resources to bypass the error.
- `GOOGLE_TOKEN_EXPIRED` / `GOOGLE_TOKEN_NOT_YET_VALID`: sign in again and check the API's clock if fresh tokens keep failing.
- `GOOGLE_TOKEN_INVALID` / `GOOGLE_IDENTITY_INVALID`: verification remains denied; use the failure reference and deployed revision to investigate. Do not share ID tokens or Authorization headers.

A browser screenshot alone cannot establish which backend failure occurred. Real Google sign-in must be retried after the diagnostic backend revision is deployed.
