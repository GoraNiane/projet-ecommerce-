const express = require('express');
const pool = require('../db');
const authenticate = require('../middleware/auth');

const router = express.Router();

// Get all ads
router.get('/', async (req, res) => {
  try {
    const [ads] = await pool.execute(`
      SELECT a.*, u.phone, u.is_pro
      FROM ads a
      JOIN users u ON a.user_id = u.id
      ORDER BY a.created_at DESC
    `);
    // Hide contacts if not unlocked or PRO
    ads.forEach(ad => {
      if (!ad.is_pro && (!ad.contact_unlocked_until || new Date(ad.contact_unlocked_until) < new Date())) {
        ad.phone = null;
      }
    });
    res.json(ads);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch ads' });
  }
});

// Get ad by ID
router.get('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const [ads] = await pool.execute(`
      SELECT a.*, u.phone, u.is_pro
      FROM ads a
      JOIN users u ON a.user_id = u.id
      WHERE a.id = ?
    `, [id]);
    if (ads.length === 0) return res.status(404).json({ error: 'Ad not found' });

    const ad = ads[0];
    // Increment views
    await pool.execute('UPDATE ads SET views = views + 1 WHERE id = ?', [id]);
    // Log view
    await pool.execute('INSERT INTO ad_views (ad_id, user_id, ip) VALUES (?, ?, ?)', [id, req.user?.id, req.ip]);

    // Hide contact if not eligible
    if (!ad.is_pro && (!ad.contact_unlocked_until || new Date(ad.contact_unlocked_until) < new Date())) {
      ad.phone = null;
    }
    res.json(ad);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch ad' });
  }
});

// Create ad (protected)
router.post('/', authenticate, async (req, res) => {
  const { title, description, category, price, images } = req.body;
  if (!title || !description) return res.status(400).json({ error: 'Title and description required' });

  // Check ad limit for non-PRO
  const [userAds] = await pool.execute('SELECT COUNT(*) as count FROM ads WHERE user_id = ?', [req.user.id]);
  const [user] = await pool.execute('SELECT is_pro FROM users WHERE id = ?', [req.user.id]);
  if (!user[0].is_pro && userAds[0].count >= 2) {
    return res.status(400).json({ error: 'Free ad limit reached. Upgrade to PRO for unlimited ads.' });
  }

  try {
    const [result] = await pool.execute(
      'INSERT INTO ads (user_id, title, description, category, price, images) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, title, description, category, price, JSON.stringify(images || [])]
    );
    res.json({ id: result.insertId, message: 'Ad created' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create ad' });
  }
});

// Update ad (protected, owner only)
router.put('/:id', authenticate, async (req, res) => {
  const { id } = req.params;
  const { title, description, category, price, images } = req.body;

  const [ads] = await pool.execute('SELECT user_id FROM ads WHERE id = ?', [id]);
  if (ads.length === 0) return res.status(404).json({ error: 'Ad not found' });
  if (ads[0].user_id !== req.user.id) return res.status(403).json({ error: 'Not authorized' });

  try {
    await pool.execute(
      'UPDATE ads SET title = ?, description = ?, category = ?, price = ?, images = ? WHERE id = ?',
      [title, description, category, price, JSON.stringify(images || []), id]
    );
    res.json({ message: 'Ad updated' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update ad' });
  }
});

// Delete ad (protected, owner only)
router.delete('/:id', authenticate, async (req, res) => {
  const { id } = req.params;

  const [ads] = await pool.execute('SELECT user_id FROM ads WHERE id = ?', [id]);
  if (ads.length === 0) return res.status(404).json({ error: 'Ad not found' });
  if (ads[0].user_id !== req.user.id) return res.status(403).json({ error: 'Not authorized' });

  try {
    await pool.execute('DELETE FROM ads WHERE id = ?', [id]);
    res.json({ message: 'Ad deleted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete ad' });
  }
});

// Get user's ads
router.get('/my', authenticate, async (req, res) => {
  try {
    const [ads] = await pool.execute('SELECT * FROM ads WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
    // Add stats
    const [views] = await pool.execute('SELECT COUNT(*) as total_views FROM ad_views WHERE ad_id IN (SELECT id FROM ads WHERE user_id = ?)', [req.user.id]);
    const [clicks] = await pool.execute('SELECT COUNT(*) as total_clicks FROM ad_views WHERE ad_id IN (SELECT id FROM ads WHERE user_id = ?) AND user_id IS NOT NULL', [req.user.id]); // Assuming click if logged user viewed
    res.json({ ads, stats: { total_views: views[0].total_views, total_clicks: clicks[0].total_clicks } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user ads' });
  }
});

// Report ad
router.post('/:id/report', authenticate, async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;
  if (!reason) return res.status(400).json({ error: 'Reason required' });

  try {
    await pool.execute('INSERT INTO reports (ad_id, reporter_id, reason) VALUES (?, ?, ?)', [id, req.user.id, reason]);
    res.json({ message: 'Report submitted' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to report ad' });
  }
});

module.exports = router;