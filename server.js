require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { getDb } = require('./src/database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize DB before routes
getDb().then(() => {
  console.log('Database ready');

  // Routes
  app.use('/api/auth', require('./src/authRoutes'));
  app.use('/api/projects', require('./src/projectRoutes'));
  app.use('/api/tasks', require('./src/taskRoutes'));
  app.use('/api/users', require('./src/userRoutes'));

  // SPA fallback
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  app.listen(PORT, () => {
    console.log(`TeamFlow running on port ${PORT}`);
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});
