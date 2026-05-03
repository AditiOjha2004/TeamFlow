const express = require('express');
const { query, queryOne, run } = require('./database');
const { auth, adminOnly } = require('./middleware');

const router = express.Router();

// GET /api/users — admin: all users; member: project teammates
router.get('/', auth, (req, res) => {
  let users;
  if (req.user.role === 'admin') {
    users = query('SELECT id, name, email, role, created_at FROM users ORDER BY name');
  } else {
    users = query(`
      SELECT DISTINCT u.id, u.name, u.email, u.role, u.created_at
      FROM users u
      JOIN project_members pm ON pm.user_id = u.id
      WHERE pm.project_id IN (
        SELECT project_id FROM project_members WHERE user_id = ?
      )
      ORDER BY u.name
    `, [req.user.id]);
  }
  res.json(users);
});

// GET /api/users/stats/dashboard — dashboard stats (MUST be before /:id)
router.get('/stats/dashboard', auth, (req, res) => {
  let stats = {};

  if (req.user.role === 'admin') {
    const taskStats = queryOne(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status='done' THEN 1 ELSE 0 END) as done,
        SUM(CASE WHEN status='in_progress' THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN status='todo' THEN 1 ELSE 0 END) as todo,
        SUM(CASE WHEN status='review' THEN 1 ELSE 0 END) as review,
        SUM(CASE WHEN due_date < DATE('now') AND status != 'done' THEN 1 ELSE 0 END) as overdue
      FROM tasks
    `);
    stats.tasks = taskStats;
    stats.projects = queryOne('SELECT COUNT(*) as total, SUM(CASE WHEN status="active" THEN 1 ELSE 0 END) as active FROM projects');
    stats.users = queryOne('SELECT COUNT(*) as total FROM users');
    stats.recent_tasks = query(`
      SELECT t.*, p.name as project_name, u.name as assignee_name
      FROM tasks t JOIN projects p ON p.id=t.project_id
      LEFT JOIN users u ON u.id=t.assignee_id
      ORDER BY t.updated_at DESC LIMIT 5
    `);
  } else {
    const taskStats = queryOne(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status='done' THEN 1 ELSE 0 END) as done,
        SUM(CASE WHEN status='in_progress' THEN 1 ELSE 0 END) as in_progress,
        SUM(CASE WHEN status='todo' THEN 1 ELSE 0 END) as todo,
        SUM(CASE WHEN status='review' THEN 1 ELSE 0 END) as review,
        SUM(CASE WHEN due_date < DATE('now') AND status != 'done' THEN 1 ELSE 0 END) as overdue
      FROM tasks
      WHERE assignee_id = ?
    `, [req.user.id]);
    stats.tasks = taskStats;
    stats.projects = queryOne(`
      SELECT COUNT(*) as total FROM project_members WHERE user_id = ?
    `, [req.user.id]);
    stats.recent_tasks = query(`
      SELECT t.*, p.name as project_name
      FROM tasks t JOIN projects p ON p.id=t.project_id
      WHERE t.assignee_id = ?
      ORDER BY t.updated_at DESC LIMIT 5
    `, [req.user.id]);
  }

  res.json(stats);
});

// GET /api/users/:id
router.get('/:id', auth, (req, res) => {
  const user = queryOne('SELECT id, name, email, role, created_at FROM users WHERE id = ?', [req.params.id]);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

// PUT /api/users/:id/role — admin only
router.put('/:id/role', auth, adminOnly, (req, res) => {
  const { role } = req.body;
  if (!['admin', 'member'].includes(role))
    return res.status(400).json({ error: 'Role must be admin or member' });

  const user = queryOne('SELECT id FROM users WHERE id = ?', [req.params.id]);
  if (!user) return res.status(404).json({ error: 'User not found' });

  run('UPDATE users SET role = ? WHERE id = ?', [role, req.params.id]);
  res.json(queryOne('SELECT id, name, email, role FROM users WHERE id = ?', [req.params.id]));
});

module.exports = router;
