const express = require('express');
const { query, queryOne, run } = require('./database');
const { auth } = require('./middleware');

const router = express.Router();

// GET /api/projects — list projects the user is part of
router.get('/', auth, (req, res) => {
  let projects;
  if (req.user.role === 'admin') {
    projects = query(`
      SELECT p.*, u.name as owner_name,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) as task_count,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'done') as done_count,
        (SELECT COUNT(*) FROM project_members pm2 WHERE pm2.project_id = p.id) as member_count
      FROM projects p
      JOIN users u ON u.id = p.owner_id
      ORDER BY p.created_at DESC
    `);
  } else {
    projects = query(`
      SELECT p.*, u.name as owner_name,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) as task_count,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id AND t.status = 'done') as done_count,
        (SELECT COUNT(*) FROM project_members pm2 WHERE pm2.project_id = p.id) as member_count
      FROM projects p
      JOIN users u ON u.id = p.owner_id
      JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
      ORDER BY p.created_at DESC
    `, [req.user.id]);
  }
  res.json(projects);
});

// POST /api/projects — create project (admin only)
router.post('/', auth, (req, res) => {
  if (req.user.role !== 'admin')
    return res.status(403).json({ error: 'Only admins can create projects' });

  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name is required' });

  const result = run(
    'INSERT INTO projects (name, description, owner_id) VALUES (?, ?, ?)',
    [name, description || '', req.user.id]
  );

  // Add creator as admin member
  run('INSERT OR IGNORE INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)',
    [result.lastID, req.user.id, 'admin']);

  const project = queryOne('SELECT * FROM projects WHERE id = ?', [result.lastID]);
  res.status(201).json(project);
});

// GET /api/projects/:id
router.get('/:id', auth, (req, res) => {
  const project = queryOne(`
    SELECT p.*, u.name as owner_name FROM projects p
    JOIN users u ON u.id = p.owner_id WHERE p.id = ?
  `, [req.params.id]);

  if (!project) return res.status(404).json({ error: 'Project not found' });

  // Check access
  if (req.user.role !== 'admin') {
    const member = queryOne('SELECT id FROM project_members WHERE project_id = ? AND user_id = ?',
      [req.params.id, req.user.id]);
    if (!member) return res.status(403).json({ error: 'Access denied' });
  }

  const members = query(`
    SELECT u.id, u.name, u.email, u.role as app_role, pm.role as project_role
    FROM project_members pm JOIN users u ON u.id = pm.user_id
    WHERE pm.project_id = ?
  `, [req.params.id]);

  res.json({ ...project, members });
});

// PUT /api/projects/:id
router.put('/:id', auth, (req, res) => {
  const project = queryOne('SELECT * FROM projects WHERE id = ?', [req.params.id]);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  if (req.user.role !== 'admin' && project.owner_id !== req.user.id)
    return res.status(403).json({ error: 'Only project owner or admin can edit' });

  const { name, description, status } = req.body;
  run('UPDATE projects SET name=?, description=?, status=? WHERE id=?',
    [name || project.name, description ?? project.description, status || project.status, req.params.id]);

  res.json(queryOne('SELECT * FROM projects WHERE id = ?', [req.params.id]));
});

// DELETE /api/projects/:id (admin only)
router.delete('/:id', auth, (req, res) => {
  if (req.user.role !== 'admin')
    return res.status(403).json({ error: 'Only admins can delete projects' });

  const project = queryOne('SELECT * FROM projects WHERE id = ?', [req.params.id]);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  run('DELETE FROM comments WHERE task_id IN (SELECT id FROM tasks WHERE project_id = ?)', [req.params.id]);
  run('DELETE FROM tasks WHERE project_id = ?', [req.params.id]);
  run('DELETE FROM project_members WHERE project_id = ?', [req.params.id]);
  run('DELETE FROM projects WHERE id = ?', [req.params.id]);

  res.json({ message: 'Project deleted' });
});

// POST /api/projects/:id/members — add member
router.post('/:id/members', auth, (req, res) => {
  const project = queryOne('SELECT * FROM projects WHERE id = ?', [req.params.id]);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  if (req.user.role !== 'admin' && project.owner_id !== req.user.id)
    return res.status(403).json({ error: 'Only admin or project owner can add members' });

  const { user_id, role } = req.body;
  if (!user_id) return res.status(400).json({ error: 'user_id is required' });

  const user = queryOne('SELECT id FROM users WHERE id = ?', [user_id]);
  if (!user) return res.status(404).json({ error: 'User not found' });

  run('INSERT OR REPLACE INTO project_members (project_id, user_id, role) VALUES (?, ?, ?)',
    [req.params.id, user_id, role || 'member']);

  res.json({ message: 'Member added' });
});

// DELETE /api/projects/:id/members/:userId
router.delete('/:id/members/:userId', auth, (req, res) => {
  const project = queryOne('SELECT * FROM projects WHERE id = ?', [req.params.id]);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  if (req.user.role !== 'admin' && project.owner_id !== req.user.id)
    return res.status(403).json({ error: 'Permission denied' });

  run('DELETE FROM project_members WHERE project_id = ? AND user_id = ?',
    [req.params.id, req.params.userId]);

  res.json({ message: 'Member removed' });
});

module.exports = router;
