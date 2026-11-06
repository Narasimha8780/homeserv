import { requireAccount } from '../middleware/accountAuth.js';
import { Router } from 'express';
import { Review } from '../models/Review.js';
import { Captain } from '../models/Captain.js';

export const reviewsRouter = Router();

reviewsRouter.get('/', async (_req, res) => {
  const reviews = await Review.find().sort({ date: -1 });
  res.json(reviews);
});

reviewsRouter.post('/', requireAccount, async (req, res) => {
  if (req.accountAuth.session.role !== 'customer') return res.status(403).json({ error: 'Sign in as a customer to review.' });
  const { captainId, rating, comment } = req.body;
  const customerName = req.accountAuth.account.name;
  if (!captainId || !customerName || !rating) {
    return res.status(400).json({ error: 'captainId, customerName and rating are required' });
  }

  const captain = await Captain.findById(captainId);
  if (!captain) return res.status(404).json({ error: 'Captain not found' });

  const review = await Review.create({
    _id: `rev-${Date.now()}`,
    captainId,
    customerId: String(req.accountAuth.account._id),
    customerName: customerName.trim() || 'Anonymous',
    rating,
    comment: (comment || '').trim(),
    date: new Date().toISOString().split('T')[0],
  });

  const newCount = captain.reviewCount + 1;
  captain.rating = Number(((captain.rating * captain.reviewCount + rating) / newCount).toFixed(2));
  captain.reviewCount = newCount;
  await captain.save();

  res.status(201).json({ review, captain });
});
