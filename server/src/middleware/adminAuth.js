import { OAuth2Client } from 'google-auth-library';
import { randomUUID } from 'node:crypto';
import { adminAuthFailure } from '../utils/adminAuthFailure.js';

export const ADMIN_EMAIL = 'admin@home-serv.in';
const google = new OAuth2Client();

async function verifyGoogleToken(token, audience) {
  const ticket = await google.verifyIdToken({ idToken: token, audience });
  return ticket.getPayload();
}

// Identity comes exclusively from Google's signed ID token, never a request email/header.
export function createRequireAdmin({ verify = verifyGoogleToken, clientId = () => process.env.GOOGLE_ADMIN_CLIENT_ID, report = (entry) => console.warn(JSON.stringify(entry)) } = {}) {
  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const audience = clientId()?.trim();
    if (!audience) return res.status(503).json({ error: 'Admin sign-in is not configured.' });
    const match = /^Bearer ([^\s]+)$/.exec(req.get('authorization') || '');
    if (!match) return res.status(401).json({ error: 'Please sign in with Google.' });
    const reject = (failure) => {
      const reference = randomUUID();
      report({ event: 'admin_google_verification_failed', code: failure.code, reference, expectedClientId: audience });
      return res.status(failure.status).json({ error: failure.error, code: failure.code, reference });
    };
    let identity;
    try {
      identity = await verify(match[1], audience);
    } catch (error) {
      return reject(adminAuthFailure(error));
    }
    if (!identity?.sub || !['accounts.google.com', 'https://accounts.google.com'].includes(identity.iss)) {
      return reject({ status: 401, code: 'GOOGLE_IDENTITY_INVALID', error: 'Google sign-in returned an invalid identity. Please sign in again.' });
    }
    if (identity.aud !== audience) {
      return reject(adminAuthFailure(new Error('Wrong recipient')));
    }
    if (!Number.isFinite(identity.exp) || identity.exp * 1000 <= Date.now()) {
      return reject({ status: 401, code: 'GOOGLE_TOKEN_EXPIRED', error: 'Your Google sign-in has expired. Please sign in again.' });
    }
    if (identity.email_verified !== true || identity.email?.toLowerCase() !== ADMIN_EMAIL) {
      return res.status(403).json({ error: `Access is restricted to ${ADMIN_EMAIL}.` });
    }
    req.admin = { email: ADMIN_EMAIL, expiresAt: identity.exp * 1000 };
    next();
  };
}

export const requireAdmin = createRequireAdmin();
