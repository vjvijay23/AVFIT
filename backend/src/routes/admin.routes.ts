import { FastifyInstance } from 'fastify';
import { pool } from '../db/index.js';

export async function adminRoutes(fastify: FastifyInstance) {
  fastify.get('/admin/analytics', async (request, reply) => {
    const expectedPassword = process.env.ADMIN_DASHBOARD_KEY || 'AVFIT@2026';
    const provided = String(
      request.headers['x-admin-password'] ||
      (request.query as Record<string, string>)?.password ||
      ''
    ).trim();

    if (!provided || provided !== expectedPassword) {
      return reply.code(401).send({ error: 'Invalid admin dashboard password.' });
    }

    try {
      const [
        usersRes,
        active24hRes,
        new7dRes,
        trafficRes,
        featuresRes,
        recentUsersRes,
        hourlyRes,
      ] = await Promise.all([
        pool.query(`SELECT COUNT(*)::int AS count FROM profiles`),
        pool.query(`
          SELECT COUNT(DISTINCT user_id)::int AS count FROM (
            SELECT user_id FROM recorded_activities WHERE created_at >= NOW() - INTERVAL '24 hours'
            UNION
            SELECT user_id FROM meals WHERE logged_at >= NOW() - INTERVAL '24 hours'
            UNION
            SELECT user_id FROM strength_workouts WHERE completed_at >= NOW() - INTERVAL '24 hours'
            UNION
            SELECT user_id FROM posts WHERE created_at >= NOW() - INTERVAL '24 hours'
          ) active_users
        `),
        pool.query(`SELECT COUNT(*)::int AS count FROM profiles WHERE created_at >= NOW() - INTERVAL '7 days'`),
        pool.query(`
          WITH days AS (
            SELECT generate_series(
              date_trunc('day', NOW() - INTERVAL '6 days'),
              date_trunc('day', NOW()),
              INTERVAL '1 day'
            ) AS day
          )
          SELECT
            to_char(d.day, 'Dy') AS day,
            COALESCE((SELECT COUNT(*)::int FROM profiles p WHERE date_trunc('day', p.created_at) = d.day), 0) AS "inCount",
            0 AS "outCount"
          FROM days d
          ORDER BY d.day ASC
        `),
        pool.query(`
          SELECT
            (SELECT COUNT(DISTINCT user_id)::int FROM meals) AS meal_users,
            (SELECT COUNT(DISTINCT user_id)::int FROM strength_workouts) AS workout_users,
            (SELECT COUNT(DISTINCT user_id)::int FROM recorded_activities) AS gps_users,
            (SELECT COUNT(DISTINCT user_id)::int FROM diet_plans) AS diet_users,
            (SELECT COUNT(DISTINCT user_id)::int FROM posts) AS community_users
        `),
        pool.query(`
          SELECT
            p.id,
            CASE WHEN LENGTH(TRIM(p.full_name)) > 0 THEN p.full_name ELSE 'AVFIT User' END AS name,
            RIGHT(p.phone, 4) AS phone_last4,
            GREATEST(
              p.updated_at,
              COALESCE((SELECT MAX(created_at) FROM recorded_activities ra WHERE ra.user_id = p.id), p.created_at),
              COALESCE((SELECT MAX(logged_at) FROM meals m WHERE m.user_id = p.id), p.created_at),
              COALESCE((SELECT MAX(completed_at) FROM strength_workouts sw WHERE sw.user_id = p.id), p.created_at),
              COALESCE((SELECT MAX(created_at) FROM posts po WHERE po.user_id = p.id), p.created_at)
            ) AS last_seen,
            (
              (SELECT COUNT(*)::int FROM recorded_activities ra WHERE ra.user_id = p.id AND ra.created_at >= NOW() - INTERVAL '7 days') +
              (SELECT COUNT(*)::int FROM meals m WHERE m.user_id = p.id AND m.logged_at >= NOW() - INTERVAL '7 days') +
              (SELECT COUNT(*)::int FROM strength_workouts sw WHERE sw.user_id = p.id AND sw.completed_at >= NOW() - INTERVAL '7 days') +
              (SELECT COUNT(*)::int FROM posts po WHERE po.user_id = p.id AND po.created_at >= NOW() - INTERVAL '7 days')
            ) AS sessions,
            CASE
              WHEN EXISTS (SELECT 1 FROM recorded_activities ra WHERE ra.user_id = p.id) THEN 'GPS Walk / Run'
              WHEN EXISTS (SELECT 1 FROM strength_workouts sw WHERE sw.user_id = p.id) THEN 'Classic / Gym Workouts'
              WHEN EXISTS (SELECT 1 FROM meals m WHERE m.user_id = p.id) THEN 'AI Food Scanner'
              WHEN EXISTS (SELECT 1 FROM diet_plans dp WHERE dp.user_id = p.id) THEN '7-Day Diet Planner'
              WHEN EXISTS (SELECT 1 FROM posts po WHERE po.user_id = p.id) THEN 'Community'
              ELSE 'Onboarding / Profile'
            END AS feature
          FROM profiles p
          ORDER BY last_seen DESC
          LIMIT 30
        `),
        pool.query(`
          WITH hours AS (
            SELECT generate_series(0, 23) AS hr
          ),
          events AS (
            SELECT EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata'))::int AS hr FROM profiles
            UNION ALL
            SELECT EXTRACT(HOUR FROM (updated_at AT TIME ZONE 'Asia/Kolkata'))::int AS hr FROM profiles
            UNION ALL
            SELECT EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata'))::int AS hr FROM recorded_activities
            UNION ALL
            SELECT EXTRACT(HOUR FROM (logged_at AT TIME ZONE 'Asia/Kolkata'))::int AS hr FROM meals
            UNION ALL
            SELECT EXTRACT(HOUR FROM (completed_at AT TIME ZONE 'Asia/Kolkata'))::int AS hr FROM strength_workouts
            UNION ALL
            SELECT EXTRACT(HOUR FROM (created_at AT TIME ZONE 'Asia/Kolkata'))::int AS hr FROM posts
          )
          SELECT
            h.hr AS hour,
            COALESCE(COUNT(e.hr), 0)::int AS count
          FROM hours h
          LEFT JOIN events e ON e.hr = h.hr
          GROUP BY h.hr
          ORDER BY h.hr ASC
        `),
      ]);

      const totalUsers = usersRes.rows[0]?.count || 0;
      const denom = Math.max(totalUsers, 1);
      const f = featuresRes.rows[0] || {};
      const pct = (n: number) => Math.min(100, Math.round((Number(n || 0) / denom) * 100));

      const hourlyActivity = (hourlyRes.rows || []).map((r: any) => ({
        hour: Number(r.hour),
        label: `${String(r.hour).padStart(2, '0')}:00`,
        count: Number(r.count || 0),
      }));
      const peakHourObj = hourlyActivity.reduce(
        (best: any, cur: any) => (cur.count > best.count ? cur : best),
        { hour: 18, label: '18:00', count: 0 }
      );
      const formatHour12 = (h: number) => {
        const suffix = h >= 12 ? 'PM' : 'AM';
        const h12 = h % 12 === 0 ? 12 : h % 12;
        return `${h12} ${suffix}`;
      };
      const peakWindow = `${formatHour12(peakHourObj.hour)} – ${formatHour12((peakHourObj.hour + 1) % 24)} IST`;

      return {
        success: true,
        generatedAt: new Date().toISOString(),
        totalUsers,
        activeUsers: active24hRes.rows[0]?.count || 0,
        newUsers7d: new7dRes.rows[0]?.count || 0,
        peakWindow,
        hourlyActivity,
        traffic: trafficRes.rows,
        features: [
          { name: 'AI Food Scanner & Meals', pct: pct(f.meal_users), users: Number(f.meal_users || 0) },
          { name: 'Classic Plans & Gym Workouts', pct: pct(f.workout_users), users: Number(f.workout_users || 0) },
          { name: 'Live GPS Walk / Run Tracking', pct: pct(f.gps_users), users: Number(f.gps_users || 0) },
          { name: '7-Day AI Diet Planner', pct: pct(f.diet_users), users: Number(f.diet_users || 0) },
          { name: 'Community Posts', pct: pct(f.community_users), users: Number(f.community_users || 0) },
        ],
        users: recentUsersRes.rows.map((u: any) => {
          const lastSeenDate = new Date(u.last_seen);
          const hoursAgo = (Date.now() - lastSeenDate.getTime()) / (1000 * 60 * 60);
          return {
            name: `${u.name} (••${u.phone_last4 || '0000'})`,
            feature: u.feature,
            sessions: Number(u.sessions || 0),
            lastSeen: lastSeenDate.toLocaleString(),
            status: hoursAgo <= 48 ? 'Active' : 'Idle',
          };
        }),
      };
    } catch (error: any) {
      request.log.error(error, 'Failed to query admin analytics');
      return reply.code(500).send({ error: 'Could not load analytics from database.' });
    }
  });
}
