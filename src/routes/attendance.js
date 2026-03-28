import { Router } from 'express';
import { pool } from '../db/pool.js';
import { authMiddleware } from '../middleware/auth.js';

export const attendanceRouter = Router();

attendanceRouter.use(authMiddleware);

function todayUtcDate() {
  return new Date().toISOString().slice(0, 10);
}

/** POST /api/attendance/check-in */
attendanceRouter.post('/check-in', async (req, res) => {
  try {
    const userId = req.user.id;
    const workDate = (req.body?.work_date || todayUtcDate()).slice(0, 10);

    const existing = await pool.query(
      `SELECT id, check_in_at, check_out_at FROM attendance
       WHERE user_id = $1 AND work_date = $2::date`,
      [userId, workDate]
    );

    if (existing.rows.length > 0) {
      const row = existing.rows[0];
      return res.status(409).json({
        success: false,
        error: 'AlreadyCheckedIn',
        message: 'Already checked in for this date',
        data: {
          attendance_id: row.id,
          work_date: workDate,
          check_in_at: row.check_in_at,
          check_out_at: row.check_out_at,
        },
      });
    }

    const insert = await pool.query(
      `INSERT INTO attendance (user_id, work_date, check_in_at)
       VALUES ($1, $2::date, NOW())
       RETURNING id, user_id, work_date, check_in_at, check_out_at, created_at`,
      [userId, workDate]
    );

    return res.status(201).json({
      success: true,
      message: 'Checked in',
      data: insert.rows[0],
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      error: 'ServerError',
      message: 'Check-in failed',
    });
  }
});

/** POST /api/attendance/check-out */
attendanceRouter.post('/check-out', async (req, res) => {
  try {
    const userId = req.user.id;
    const workDate = (req.body?.work_date || todayUtcDate()).slice(0, 10);

    const result = await pool.query(
      `UPDATE attendance
       SET check_out_at = NOW()
       WHERE user_id = $1 AND work_date = $2::date AND check_out_at IS NULL
       RETURNING id, user_id, work_date, check_in_at, check_out_at, created_at`,
      [userId, workDate]
    );

    if (result.rows.length === 0) {
      const check = await pool.query(
        `SELECT id, check_in_at, check_out_at FROM attendance
         WHERE user_id = $1 AND work_date = $2::date`,
        [userId, workDate]
      );
      if (check.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: 'NotFound',
          message: 'No check-in found for this date',
        });
      }
      return res.status(409).json({
        success: false,
        error: 'AlreadyCheckedOut',
        message: 'Already checked out for this date',
        data: check.rows[0],
      });
    }

    return res.json({
      success: true,
      message: 'Checked out',
      data: result.rows[0],
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      error: 'ServerError',
      message: 'Check-out failed',
    });
  }
});

/** GET /api/attendance/me — recent attendance for logged-in user */
attendanceRouter.get('/me', async (req, res) => {
  try {
    const userId = req.user.id;
    const limit = Math.min(Number(req.query.limit) || 30, 100);

    const result = await pool.query(
      `SELECT id, work_date, check_in_at, check_out_at, created_at
       FROM attendance
       WHERE user_id = $1
       ORDER BY work_date DESC
       LIMIT $2`,
      [userId, limit]
    );

    return res.json({
      success: true,
      data: { records: result.rows },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      error: 'ServerError',
      message: 'Could not load attendance',
    });
  }
});

/** GET /api/attendance/today — today’s row if any */
attendanceRouter.get('/today', async (req, res) => {
  try {
    const userId = req.user.id;
    const workDate = (req.query.work_date || todayUtcDate()).slice(0, 10);

    const result = await pool.query(
      `SELECT id, work_date, check_in_at, check_out_at, created_at
       FROM attendance
       WHERE user_id = $1 AND work_date = $2::date`,
      [userId, workDate]
    );

    return res.json({
      success: true,
      data: { record: result.rows[0] || null, work_date: workDate },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      error: 'ServerError',
      message: 'Could not load today attendance',
    });
  }
});
