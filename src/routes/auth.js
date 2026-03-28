import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool } from '../db/pool.js';
import { config } from '../config.js';

export const authRouter = Router();

function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
}

/** POST /api/auth/register — create employee account */
authRouter.post('/register', async (req, res) => {
  try {
    const { email, password, full_name } = req.body || {};
    if (!email || !password || !full_name) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'email, password, and full_name are required',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (email, password_hash, full_name)
       VALUES ($1, $2, $3)
       RETURNING id, email, full_name, created_at`,
      [email.trim().toLowerCase(), passwordHash, full_name.trim()]
    );

    const user = result.rows[0];
    const token = signToken(user);

    return res.status(201).json({
      success: true,
      message: 'User registered',
      data: {
        user: {
          id: user.id,
          email: user.email,
          full_name: user.full_name,
          created_at: user.created_at,
        },
        token,
        token_type: 'Bearer',
      },
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        error: 'Conflict',
        message: 'Email already registered',
      });
    }
    console.error(err);
    return res.status(500).json({
      success: false,
      error: 'ServerError',
      message: 'Registration failed',
    });
  }
});

/** POST /api/auth/login */
authRouter.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        error: 'ValidationError',
        message: 'email and password are required',
      });
    }

    const result = await pool.query(
      `SELECT id, email, password_hash, full_name, created_at
       FROM users WHERE email = $1`,
      [email.trim().toLowerCase()]
    );

    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Invalid email or password',
      });
    }

    const token = signToken(user);

    return res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user.id,
          email: user.email,
          full_name: user.full_name,
          created_at: user.created_at,
        },
        token,
        token_type: 'Bearer',
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      error: 'ServerError',
      message: 'Login failed',
    });
  }
});
