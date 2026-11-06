import { randomBytes, createHash } from 'node:crypto';
import { Session } from '../models/Session.js';

export const tokenHash = (token) => createHash('sha256').update(token).digest('hex');
export async function issueSession(role, account) {
  if (account.deletionPending) throw new Error('Account deletion is in progress');
  const token = randomBytes(32).toString('hex');
  await Session.create({ _id: tokenHash(token), role, accountId: String(account._id), expiresAt: new Date(Date.now() + 30 * 86400000) });
  return token;
}
