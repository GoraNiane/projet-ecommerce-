const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');

const router = express.Router();

// Mock OTP storage (in production, use Redis or DB)
const otpStorage = new Map();

// Send OTP
router.post('/send-otp', async (req, res) => {
  const { phone } = req.body;
  if (!phone) return res.status(400).json({ error: 'Phone required' });

  // Check if user exists
  const [users] = await pool.execute('SELECT id FROM users WHERE phone = ?', [phone]);
  if (users.length > 0) return res.status(400).json({ error: 'Phone already registered' });

  // Generate OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  otpStorage.set(phone, { otp, expires: Date.now() + 5 * 60 * 1000 }); // 5 min

  // In production, send SMS here
  console.log(`OTP for ${phone}: ${otp}`);

  res.json({ message: 'OTP sent' });
});

// Register
router.post('/register', async (req, res) => {
  const { phone, password, otp, securityQuestions } = req.body;
  if (!phone || !password || !otp || !securityQuestions) {
    return res.status(400).json({ error: 'All fields required' });
  }

  // Verify OTP
  const stored = otpStorage.get(phone);
  if (!stored || stored.otp !== otp || Date.now() > stored.expires) {
    return res.status(400).json({ error: 'Invalid or expired OTP' });
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, 10);

  // Hash security questions
  const hashedQuestions = {};
  for (const [question, answer] of Object.entries(securityQuestions)) {
    hashedQuestions[question] = await bcrypt.hash(answer, 10);
  }

  try {
    await pool.execute(
      'INSERT INTO users (phone, password_hash, security_questions, verified) VALUES (?, ?, ?, ?)',
      [phone, passwordHash, JSON.stringify(hashedQuestions), true]
    );
    otpStorage.delete(phone);
    res.json({ message: 'Registration successful' });
  } catch (error) {
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
router.post('/login', async (req, res) => {
  const { phone, password } = req.body;
  if (!phone || !password) return res.status(400).json({ error: 'Phone and password required' });

  const [users] = await pool.execute('SELECT * FROM users WHERE phone = ?', [phone]);
  if (users.length === 0) return res.status(400).json({ error: 'User not found' });

  const user = users[0];
  const validPassword = await bcrypt.compare(password, user.password_hash);
  if (!validPassword) return res.status(400).json({ error: 'Invalid password' });

  const token = jwt.sign({ id: user.id, phone: user.phone }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user.id, phone: user.phone, is_pro: user.is_pro } });
});

module.exports = router;