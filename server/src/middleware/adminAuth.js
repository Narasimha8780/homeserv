import { OAuth2Client } from 'google-auth-library';

export const ADMIN_EMAIL = 'admin@home-serv.in';
const google = new OAuth2Client();

async function verifyGoogleToken(token, audience) {
  const ticket = await google.verifyIdToken({ idToken: token, audience });
  return ticket.getPayload();
}

// Identity comes exclusively from Google's signed ID token, never a request email/header.
export function createRequireAdmin({ verify = verifyGoogleToken, clientId = () => process.env.GOOGLE_ADMIN_CLIENT_ID } = {}) {
  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const audience = clientId();
    if (!audience) return res.status(503).json({ error: 'Admin sign-in is not configured.' });
    const match = /^Bearer ([^\s]+)$/.exec(req.get('authorization') || '');
    if (!match) return res.status(401).json({ error: 'Please sign in with Google.' });
    let identity;
    try {
      identity = await verify(match[1], audience);
    } catch {
      return res.status(401).json({ error: 'Your sign-in has expired or is invalid. Please sign in again.' });
    }
    if (!identity?.sub || identity.aud !== audience ||
        !['accounts.google.com', 'https://accounts.google.com'].includes(identity.iss) ||
        !Number.isFinite(identity.exp) || identity.exp * 1000 <= Date.now()) {
      return res.status(401).json({ error: 'Your sign-in has expired or is invalid. Please sign in again.' });
    }
    if (identity.email_verified !== true || identity.email?.toLowerCase() !== ADMIN_EMAIL) {
      return res.status(403).json({ error: `Access is restricted to ${ADMIN_EMAIL}.` });
    }
    req.admin = { email: ADMIN_EMAIL, expiresAt: identity.exp * 1000 };
    next();
  };
}

export const requireAdmin = createRequireAdmin();
