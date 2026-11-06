import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  _id: String, // SHA-256 of the bearer token, never the raw credential.
  role: { type: String, enum: ['customer', 'captain'], required: true },
  accountId: { type: String, required: true, index: true },
  expiresAt: { type: Date, required: true },
}, { versionKey: false });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Session = mongoose.model('Session', schema);
