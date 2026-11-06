import { requireAccount } from '../middleware/accountAuth.js';
import { issueSession } from '../utils/sessions.js';
import { Category } from '../models/Category.js';
import { validateCaptainSubcategories } from '../utils/captainServices.js';
import { Router } from 'express';
import { Captain } from '../models/Captain.js';
import { validatePin, hashPin } from '../utils/pin.js';
import { redeemVerificationToken } from '../utils/verificationToken.js';

export const captainsRouter = Router();

captainsRouter.get('/', async (_req, res) => {
  const captains = await Captain.find({ deletionPending: { $ne: true } }).sort({ createdAt: -1 });
  res.json(captains);
});

captainsRouter.post('/', async (req, res) => {
  const {
    name, whatsapp, avatar, cityId, areas, categories,
    experienceYears, bio, languages, startingPrice, pin, verificationToken,
  } = req.body;

  if (!name || !cityId || !categories?.length || !areas?.length) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  if (!Array.isArray(categories) || categories.some((id) => typeof id !== 'string')) {
    return res.status(400).json({ error: 'Categories must be a list of service IDs.' });
  }
  let subcategories;
  try {
    subcategories = validateCaptainSubcategories(req.body.subcategories, categories, await Category.find().lean());
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }

  const pinError = validatePin(pin);
  if (pinError) return res.status(400).json({ error: pinError });

  // The number comes from the OTP verification token — never the form field — so a
  // listing can only be created for a number its owner has proven they hold.
  const phoneNormalized = await redeemVerificationToken(verificationToken);
  if (!phoneNormalized) {
    return res.status(400).json({ error: 'Verification expired. Please verify your number again.' });
  }
  if (await Captain.findOne({ phoneNormalized })) {
    return res.status(409).json({ error: 'This number is already registered. Please sign in.' });
  }

  const id = `cap-${Date.now()}`;
  const captain = await Captain.create({
    _id: id,
    name,
    phone: `+91 ${phoneNormalized}`,
    phoneNormalized,
    pinHash: await hashPin(pin),
    whatsapp,
    avatar,
    cityId,
    areas,
    categories,
    subcategories,
    experienceYears: experienceYears || 0,
    bio: bio || 'Experienced local professional ready to help with your requirements.',
    languages: languages || [],
    startingPrice,
    rating: 0,
    reviewCount: 0,
    isAvailable: true,
    kycStatus: 'pending',
    aadhaarMasked: 'XXXX-XXXX-' + Math.floor(1000 + Math.random() * 8999),
    profileViews: 0,
    contactClicks: 0,
  });
  res.status(201).json({ captain, sessionToken: await issueSession('captain', captain) });
});

captainsRouter.patch('/:id', async (req, res, next) => {
  // Verification and review totals cannot be edited through a public profile update.
  if (['kycStatus', 'rating', 'reviewCount'].some((field) => field in req.body)) {
    return res.status(403).json({ error: 'Verification and review totals cannot be changed here.' });
  }
  return requireAccount(req, res, () => updateOwnProfile(req, res).catch(next));
});

async function updateOwnProfile(req, res) {
  if (req.accountAuth.session.role !== 'captain' || String(req.accountAuth.account._id) !== req.params.id) {
    return res.status(403).json({ error: 'You can only edit your own profile.' });
  }
  const allowed = ['bio', 'areas', 'startingPrice', 'isAvailable'];
  const updates = {};
  for (const key of allowed) {
    if (key in req.body) updates[key] = req.body[key];
  }
  if ('subcategories' in req.body) {
    const existing = await Captain.findById(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Captain not found' });
    try {
      updates.subcategories = validateCaptainSubcategories(req.body.subcategories, existing.categories, await Category.find().lean());
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  }
  const captain = await Captain.findByIdAndUpdate(req.params.id, updates, { new: true });
  if (!captain) return res.status(404).json({ error: 'Captain not found' });
  res.json(captain);
}

captainsRouter.patch('/:id/view', async (req, res) => {
  const captain = await Captain.findByIdAndUpdate(
    req.params.id,
    { $inc: { profileViews: 1 } },
    { new: true }
  );
  if (!captain) return res.status(404).json({ error: 'Captain not found' });
  res.json(captain);
});

captainsRouter.patch('/:id/contact', async (req, res) => {
  const captain = await Captain.findByIdAndUpdate(
    req.params.id,
    { $inc: { contactClicks: 1 } },
    { new: true }
  );
  if (!captain) return res.status(404).json({ error: 'Captain not found' });
  res.json(captain);
});

export async function verifyCaptain(req, res) {
  const { kycStatus } = req.body;
  if (!['verified', 'rejected'].includes(kycStatus)) {
    return res.status(400).json({ error: 'Choose verified or rejected.' });
  }
  const captain = await Captain.findByIdAndUpdate(req.params.id, { kycStatus }, { new: true, runValidators: true });
  if (!captain) return res.status(404).json({ error: 'Captain not found' });
  res.json(captain);
}
