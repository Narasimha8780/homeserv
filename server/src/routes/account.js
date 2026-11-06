import { Otp } from '../models/Otp.js';
import { PhoneVerification } from '../models/PhoneVerification.js';
import { Router } from 'express';
import { requireAccount } from '../middleware/accountAuth.js';
import { Session } from '../models/Session.js';
import { Review } from '../models/Review.js';

export const accountRouter = Router();
accountRouter.use(requireAccount);
accountRouter.get('/session', (req, res) => {
  const { session, account } = req.accountAuth;
  res.json({ role: session.role, account });
});
accountRouter.post('/signout', async (req, res) => {
  await Session.deleteOne({ _id: req.accountAuth.session._id });
  res.json({ ok: true });
});
accountRouter.delete('/account', async (req, res) => {
  const { session, account, Model } = req.accountAuth;
  // Disable sign-in and protected actions first. Cleanup can be retried with the
  // same session if a database operation fails; never report partial success.
  await Model.updateOne({ _id: account._id }, { $set: { deletionPending: true } });
  if (session.role === 'captain') {
    await Review.deleteMany({ captainId: String(account._id) });
  } else {
    // Reviews created before customerId was introduced cannot safely be matched
    // by name (names are not unique). Handle those through the privacy contact.
    await Review.updateMany({ customerId: String(account._id) }, { $set: { customerName: 'Deleted user', comment: '' }, $unset: { customerId: '' } });
  }
  await Otp.deleteOne({ _id: account.phoneNormalized });
  await PhoneVerification.deleteMany({ phoneNormalized: account.phoneNormalized });
  await Model.deleteOne({ _id: account._id });
  await Session.deleteMany({ role: session.role, accountId: String(account._id) });
  res.json({ deleted: true });
});
