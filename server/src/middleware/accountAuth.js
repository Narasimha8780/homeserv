import { Session } from '../models/Session.js';
import { Customer } from '../models/Customer.js';
import { Captain } from '../models/Captain.js';
import { tokenHash } from '../utils/sessions.js';

export async function requireAccount(req, res, next) {
  const token = /^Bearer ([a-f0-9]{64})$/.exec(req.get('Authorization') || '')?.[1];
  if (!token) return res.status(401).json({ error: 'Please sign in again.' });
  const session = await Session.findById(tokenHash(token));
  if (!session || session.expiresAt <= new Date()) return res.status(401).json({ error: 'Please sign in again.' });
  const Model = session.role === 'captain' ? Captain : Customer;
  const account = await Model.findById(session.accountId);
  const retryDeletion = req.method === 'DELETE' && req.path === '/account';
  if (!account && retryDeletion) {
    await Session.deleteMany({ role: session.role, accountId: session.accountId });
    return res.json({ deleted: true });
  }
  if (account?.deletionPending && req.path === '/session') return res.status(409).json({ error: 'Deletion is in progress. Retry Delete account to finish.' });
  if (!account || (account.deletionPending && !retryDeletion)) return res.status(401).json({ error: 'This account is no longer available.' });
  req.accountAuth = { session, account, Model };
  next();
}
