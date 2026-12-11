import Subscriber from '../models/Subscriber.js';
import { isValidEmail, cleanString } from '../utils/content.js';

// Real subscription storage. Sending the actual newsletter still needs an
// email provider (documented in docs/FINAL_AUDIT_REPORT.md) — nothing is faked.
export const subscribe = async (req, res, next) => {
  try {
    const email = cleanString(req.body?.email, 254).toLowerCase();
    if (!isValidEmail(email)) return res.status(400).json({ message: 'Please provide a valid email address' });
    const existing = await Subscriber.findOne({ email }).select('_id').lean();
    if (existing) return res.json({ message: 'You are already subscribed', alreadySubscribed: true });
    await Subscriber.create({ email });
    return res.status(201).json({ message: 'Subscribed — welcome to Slow Brew' });
  } catch (error) { return next(error); }
};
