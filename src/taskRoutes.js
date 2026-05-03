const express = require('express');
const { query, queryOne, run } = require('./database');
const { auth } = require('./middleware');

const router = express.Router();

function canAccessProject(userId, userRole, projectId) {
  if (userRole === 'admin') return true;
  const m = queryOne('SELECT id FROM project_members WHERE project_id = ? AND user_id = ?', [projectId, userId]);
  return !!m;
}

// GET /api/tasks — all tasks for current user (dashboard)
router.get('/', auth, (req, res) => {
  let tasks;
  if (req.user.role === 'admin') {
    tasks = query(`
      SELECT t.*, p.name as project_name, 
        u.name as assignee_name, c.name as creator_name
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      LEFT JOIN users u ON u.id = t.assignee_id
      JOIN users c ON c.id = t.creator_id
      ORDER BY t.created_at DESC
    `);
  } else {
    tasks = query(`
      SELECT t.*, p.name as project_name,
        u.name as assignee_name, c.name as creator_name
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
      LEFT JOIN users u ON u.id = t.assignee_id
      JOIN users c ON c.id = t.creator_id
      ORDER BY t.created_at DESC
    `, [req.user.id]);
  }
  res.json(tasks);
});

// GET /api/tasks/my — tasks assigned to me
router.get('/my', auth, (req, res) => {
  const tasks = query(`
    SELECT t.*, p.name as project_name, c.name as creator_name
    FROM tasks t
    JOIN projects p ON p.id = t.project_id
    JOIN users c ON c.id = t.creator_id
    WHERE t.assignee_id = ?
    ORDER BY 
      CASE t.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
      t.due_date ASC
  `, [req.user.id]);
  res.json(tasks);
});

// GET /api/tasks/project/:projectId
router.get('/project/:projectId', auth, (req, res) => {
  if (!canAccessProject(req.user.id, req.user.role, req.params.projectId))
    return res.status(403).json({ error: 'Access denied' });

  const tasks = query(`
    SELECT t.*, u.name as assignee_name, c.name as creator_name
    FROM tasks t
    LEFT JOIN users u ON u.id = t.assignee_id
    JOIN users c ON c.id = t.creator_id
    WHERE t.project_id = ?
    ORDER BY 
      CASE t.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
      t.created_at DESC
  `, [req.params.projectId]);
  res.json(tasks);
});

// POST /api/tasks
router.post('/', auth, (req, res) => {
  const { title, description, project_id, assignee_id, priority, due_date, status } = req.body;
  if (!title || !project_id)
    return res.status(400).json({ error: 'Title and project_id are required' });

  if (!canAccessProject(req.user.id, req.user.role, project_id))
    return res.status(403).json({ error: 'Access denied' });

  const result = run(`
    INSERT INTO tasks (title, description, project_id, assignee_id, creator_id, priority, due_date, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `, [title, description || '', project_id, assignee_id || null,
      req.user.id, priority || 'medium', due_date || null, status || 'todo']);

  const task = queryOne(`
    SELECT t.*, u.name as assignee_name, c.name as creator_name, p.name as project_name
    FROM tasks t
    LEFT JOIN users u ON u.id = t.assignee_id
    JOIN users c ON c.id = t.creator_id
    JOIN projects p ON p.id = t.project_id
    WHERE t.id = ?
  `, [result.lastID]);

  res.status(201).json(task);
});

// GET /api/tasks/:id
router.get('/:id', auth, (req, res) => {
  const task = queryOne(`
    SELECT t.*, u.name as assignee_name, c.name as creator_name, p.name as project_name
    FROM tasks t
    LEFT JOIN users u ON u.id = t.assignee_id
    JOIN users c ON c.id = t.creator_id
    JOIN projects p ON p.id = t.project_id
    WHERE t.id = ?
  `, [req.params.id]);

  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (!canAccessProject(req.user.id, req.user.role, task.project_id))
    return res.status(403).json({ error: 'Access denied' });

  const comments = query(`
    SELECT cm.*, u.name as user_name FROM comments cm
    JOIN users u ON u.id = cm.user_id
    WHERE cm.task_id = ? ORDER BY cm.created_at ASC
  `, [req.params.id]);

  res.json({ ...task, comments });
});

// PUT /api/tasks/:id
router.put('/:id', auth, (req, res) => {
  const task = queryOne('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (!canAccessProject(req.user.id, req.user.role, task.project_id))
    return res.status(403).json({ error: 'Access denied' });

  const { title, description, status, priority, assignee_id, due_date } = req.body;

  run(`UPDATE tasks SET 
    title=?, description=?, status=?, priority=?, assignee_id=?, due_date=?,
    updated_at=CURRENT_TIMESTAMP WHERE id=?`,
    [title || task.title, description ?? task.description,
     status || task.status, priority || task.priority,
     assignee_id !== undefined ? (assignee_id || null) : task.assignee_id,
     due_date !== undefined ? (due_date || null) : task.due_date,
     req.params.id]);

  const updated = queryOne(`
    SELECT t.*, u.name as assignee_name, c.name as creator_name, p.name as project_name
    FROM tasks t LEFT JOIN users u ON u.id = t.assignee_id
    JOIN users c ON c.id = t.creator_id JOIN projects p ON p.id = t.project_id
    WHERE t.id = ?
  `, [req.params.id]);
  res.json(updated);
});

// DELETE /api/tasks/:id
router.delete('/:id', auth, (req, res) => {
  const task = queryOne('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (!canAccessProject(req.user.id, req.user.role, task.project_id))
    return res.status(403).json({ error: 'Access denied' });

  if (req.user.role !== 'admin' && task.creator_id !== req.user.id)
    return res.status(403).json({ error: 'Only task creator or admin can delete' });

  run('DELETE FROM comments WHERE task_id = ?', [req.params.id]);
  run('DELETE FROM tasks WHERE id = ?', [req.params.id]);
  res.json({ message: 'Task deleted' });
});

// POST /api/tasks/:id/comments
router.post('/:id/comments', auth, (req, res) => {
  const task = queryOne('SELECT * FROM tasks WHERE id = ?', [req.params.id]);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (!canAccessProject(req.user.id, req.user.role, task.project_id))
    return res.status(403).json({ error: 'Access denied' });

  const { content } = req.body;
  if (!content) return res.status(400).json({ error: 'Comment content is required' });

  const result = run('INSERT INTO comments (task_id, user_id, content) VALUES (?, ?, ?)',
    [req.params.id, req.user.id, content]);

  const comment = queryOne(`
    SELECT cm.*, u.name as user_name FROM comments cm
    JOIN users u ON u.id = cm.user_id WHERE cm.id = ?
  `, [result.lastID]);
  res.status(201).json(comment);
});

module.exports = router;
