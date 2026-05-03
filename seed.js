/**
 * Seed script — creates demo admin + member + projects + tasks
 * Run: node seed.js
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');

async function seed() {
  const { getDb, run, queryOne, query } = require('./src/database');
  await getDb();

  console.log('Seeding demo data...');

  // Admin user
  const adminHash = await bcrypt.hash('password123', 10);
  run('INSERT OR IGNORE INTO users (name, email, password, role) VALUES (?,?,?,?)',
    ['Alex Admin', 'admin@demo.com', adminHash, 'admin']);

  // Member user
  const memberHash = await bcrypt.hash('password123', 10);
  run('INSERT OR IGNORE INTO users (name, email, password, role) VALUES (?,?,?,?)',
    ['Sam Member', 'member@demo.com', memberHash, 'member']);

  const admin = queryOne('SELECT id FROM users WHERE email=?', ['admin@demo.com']);
  const member = queryOne('SELECT id FROM users WHERE email=?', ['member@demo.com']);

  // Projects
  run('INSERT OR IGNORE INTO projects (name, description, owner_id) VALUES (?,?,?)',
    ['Website Redesign', 'Redesign the company website with a modern look and feel', admin.id]);
  run('INSERT OR IGNORE INTO projects (name, description, owner_id) VALUES (?,?,?)',
    ['Mobile App v2', 'Build the next version of our mobile app with new features', admin.id]);

  const proj1 = queryOne('SELECT id FROM projects WHERE name=?', ['Website Redesign']);
  const proj2 = queryOne('SELECT id FROM projects WHERE name=?', ['Mobile App v2']);

  // Members
  run('INSERT OR IGNORE INTO project_members (project_id, user_id, role) VALUES (?,?,?)', [proj1.id, admin.id, 'admin']);
  run('INSERT OR IGNORE INTO project_members (project_id, user_id, role) VALUES (?,?,?)', [proj1.id, member.id, 'member']);
  run('INSERT OR IGNORE INTO project_members (project_id, user_id, role) VALUES (?,?,?)', [proj2.id, admin.id, 'admin']);
  run('INSERT OR IGNORE INTO project_members (project_id, user_id, role) VALUES (?,?,?)', [proj2.id, member.id, 'member']);

  // Tasks
  const tasks = [
    { title:'Design new homepage', desc:'Create mockups for the new homepage layout', project_id:proj1.id, assignee_id:member.id, creator_id:admin.id, status:'in_progress', priority:'high', due_date:'2026-05-15' },
    { title:'Set up CI/CD pipeline', desc:'Configure GitHub Actions for automated deployments', project_id:proj1.id, assignee_id:admin.id, creator_id:admin.id, status:'todo', priority:'medium', due_date:'2026-05-20' },
    { title:'Write API documentation', desc:'Document all REST endpoints with examples', project_id:proj1.id, assignee_id:null, creator_id:admin.id, status:'todo', priority:'low', due_date:'2026-06-01' },
    { title:'User authentication flow', desc:'Implement JWT-based auth for the mobile app', project_id:proj2.id, assignee_id:member.id, creator_id:admin.id, status:'done', priority:'urgent', due_date:'2026-04-30' },
    { title:'Push notifications', desc:'Integrate Firebase for push notifications', project_id:proj2.id, assignee_id:admin.id, creator_id:admin.id, status:'review', priority:'high', due_date:'2026-05-10' },
    { title:'Fix login bug', desc:'Users unable to login on Android 12', project_id:proj2.id, assignee_id:member.id, creator_id:member.id, status:'in_progress', priority:'urgent', due_date:'2026-04-28' },
  ];

  for (const t of tasks) {
    run('INSERT OR IGNORE INTO tasks (title, description, project_id, assignee_id, creator_id, status, priority, due_date) VALUES (?,?,?,?,?,?,?,?)',
      [t.title, t.desc, t.project_id, t.assignee_id, t.creator_id, t.status, t.priority, t.due_date]);
  }

  console.log('✓ Seeded successfully!');
  console.log('  Admin:  admin@demo.com / password123');
  console.log('  Member: member@demo.com / password123');
  process.exit(0);
}

seed().catch(e => { console.error(e); process.exit(1); });
