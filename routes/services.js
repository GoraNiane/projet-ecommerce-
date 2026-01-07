const express = require('express');
const pool = require('../db');
const authenticate = require('../middleware/auth');

const router = express.Router();

// Unlock contact
router.post('/unlock-contact', authenticate, async (req, res) => {
  const { ad_id, duration } = req.body; // duration: '48h' or '7d'
  if (!ad_id || !duration) return res.status(400).json({ error: 'Ad ID and duration required' });

  const amount = duration === '48h' ? 300 : 500;
  const hours = duration === '48h' ? 48 : 168; // 7*24

  // Mock payment success
  // In production, integrate payment gateway

  try {
    // Record payment
    await pool.execute(
      'INSERT INTO payments (user_id, ad_id, type, amount, status) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, ad_id, `contact_unlock_${duration}`, amount, 'completed']
    );

    // Update ad
    const unlockUntil = new Date(Date.now() + hours * 60 * 60 * 1000);
    await pool.execute('UPDATE ads SET contact_unlocked_until = ? WHERE id = ?', [unlockUntil, ad_id]);

    res.json({ message: 'Contact unlocked', unlock_until: unlockUntil });
  } catch (error) {
    res.status(500).json({ error: 'Failed to unlock contact' });
  }
});

// Boost ad
router.post('/boost', authenticate, async (req, res) => {
  const { ad_id, type } = req.body; // type: 'top_category', 'homepage', 'serious'
  if (!ad_id || !type) return res.status(400).json({ error: 'Ad ID and type required' });

  let amount, durationHours;
  if (type === 'top_category') { amount = 500; durationHours = 72; }
  else if (type === 'homepage') { amount = 1000; durationHours = 120; }
  else if (type === 'serious') { amount = 300; durationHours = null; } // Permanent badge

  // Mock payment

  try {
    await pool.execute(
      'INSERT INTO payments (user_id, ad_id, type, amount, status) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, ad_id, `boost_${type}`, amount, 'completed']
    );

    const boostUntil = durationHours ? new Date(Date.now() + durationHours * 60 * 60 * 1000) : null;
    await pool.execute('UPDATE ads SET boost_type = ?, boost_until = ? WHERE id = ?', [type, boostUntil, ad_id]);

    res.json({ message: 'Ad boosted', boost_until: boostUntil });
  } catch (error) {
    res.status(500).json({ error: 'Failed to boost ad' });
  }
});

// Subscribe to PRO
router.post('/subscribe-pro', authenticate, async (req, res) => {
  const amount = 3000;

  // Mock payment

  try {
    await pool.execute(
      'INSERT INTO payments (user_id, type, amount, status) VALUES (?, ?, ?, ?)',
      [req.user.id, 'subscription_pro', amount, 'completed']
    );

    const proExpires = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
    await pool.execute('UPDATE users SET is_pro = 1, pro_expires_at = ? WHERE id = ?', [proExpires, req.user.id]);

    res.json({ message: 'Subscribed to PRO', expires_at: proExpires });
  } catch (error) {
    res.status(500).json({ error: 'Failed to subscribe' });
  }
});

module.exports = router;