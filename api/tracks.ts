import type { VercelRequest, VercelResponse } from '@vercel/node';
import pg from 'pg';

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const name = String(req.query.name ?? '');
  if (!name) {
    res.status(400).json({ error: 'Parameter name is required' });
    return;
  }
  try {
    const { rows } = await pool.query(
      `SELECT to_char(obs_time, 'YYYY-MM-DD HH24:MI') AS time, lat, lon, wind_kt, pressure_hpa
       FROM tracks WHERE name = $1 ORDER BY obs_time`,
      [name],
    );
    res.status(200).json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Database query failed' });
  }
}