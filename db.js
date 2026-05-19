const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const bcrypt = require('bcryptjs');

const dbPath = path.join(__dirname, 'database.sqlite');
const db = new sqlite3.Database(dbPath);

// Promisified database helpers
const dbRun = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) {
        console.error('Database run error:', err, 'SQL:', sql);
        reject(err);
      } else {
        resolve(this);
      }
    });
  });
};

const dbAll = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        console.error('Database all error:', err, 'SQL:', sql);
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
};

const dbGet = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        console.error('Database get error:', err, 'SQL:', sql);
        reject(err);
      } else {
        resolve(row);
      }
    });
  });
};

// Initialize database schema and seed if empty
const initDb = async () => {
  try {
    // Enable foreign keys
    await dbRun('PRAGMA foreign_keys = ON;');

    // Users table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT CHECK(role IN ('Admin', 'Member')) DEFAULT 'Member',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Projects table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS projects (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        created_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Project Members bridge table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS project_members (
        project_id INTEGER,
        user_id INTEGER,
        PRIMARY KEY (project_id, user_id),
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    `);

    // Tasks table
    await dbRun(`
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        project_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        status TEXT CHECK(status IN ('To Do', 'In Progress', 'In Review', 'Done')) DEFAULT 'To Do',
        priority TEXT CHECK(priority IN ('Low', 'Medium', 'High')) DEFAULT 'Medium',
        assigned_to INTEGER,
        due_date TEXT,
        created_by INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL,
        FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
      )
    `);

    // Seed data if no users exist
    const userCount = await dbGet('SELECT COUNT(*) as count FROM users');
    if (userCount.count === 0) {
      console.log('Seeding initial demo data...');
      
      const adminPass = bcrypt.hashSync('admin123', 10);
      const memberPass = bcrypt.hashSync('member123', 10);

      // 1. Seed Users
      const adminResult = await dbRun(
        'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
        ['Ajit Babu', 'admin@example.com', adminPass, 'Admin']
      );
      const adminId = adminResult.lastID;

      const user1Result = await dbRun(
        'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
        ['Sarah Connor', 'sarah@example.com', memberPass, 'Member']
      );
      const user1Id = user1Result.lastID;

      const user2Result = await dbRun(
        'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
        ['John Doe', 'john@example.com', memberPass, 'Member']
      );
      const user2Id = user2Result.lastID;

      const user3Result = await dbRun(
        'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
        ['Jane Smith', 'jane@example.com', memberPass, 'Member']
      );
      const user3Id = user3Result.lastID;

      // 2. Seed Projects
      const proj1Result = await dbRun(
        'INSERT INTO projects (name, description, created_by) VALUES (?, ?, ?)',
        ['Website Redesign', 'Revamp corporate website to modern aesthetics with interactive dark mode and glassmorphism UI.', adminId]
      );
      const proj1Id = proj1Result.lastID;

      const proj2Result = await dbRun(
        'INSERT INTO projects (name, description, created_by) VALUES (?, ?, ?)',
        ['Mobile App Development', 'Build native iOS and Android client applications with live synchronization and offline caching.', adminId]
      );
      const proj2Id = proj2Result.lastID;

      const proj3Result = await dbRun(
        'INSERT INTO projects (name, description, created_by) VALUES (?, ?, ?)',
        ['Product Launch Campaign', 'Plan and execute marketing strategies and social outreach for Q3 release.', adminId]
      );
      const proj3Id = proj3Result.lastID;

      // 3. Seed Project Memberships
      // Website redesign members
      await dbRun('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)', [proj1Id, adminId]);
      await dbRun('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)', [proj1Id, user1Id]);
      await dbRun('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)', [proj1Id, user2Id]);

      // Mobile app members
      await dbRun('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)', [proj2Id, adminId]);
      await dbRun('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)', [proj2Id, user2Id]);
      await dbRun('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)', [proj2Id, user3Id]);

      // Product launch members
      await dbRun('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)', [proj3Id, adminId]);
      await dbRun('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)', [proj3Id, user1Id]);
      await dbRun('INSERT INTO project_members (project_id, user_id) VALUES (?, ?)', [proj3Id, user3Id]);

      // 4. Seed Tasks
      const getRelativeDateString = (offsetDays) => {
        const d = new Date();
        d.setDate(d.getDate() + offsetDays);
        return d.toISOString().split('T')[0];
      };

      // Project 1 Tasks (Website Redesign)
      await dbRun(`
        INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [proj1Id, 'Design Homepage UI Mockup', 'Create full Figma mockup with responsive layouts and dark/light components.', 'Done', 'High', user1Id, getRelativeDateString(-3), adminId]);

      await dbRun(`
        INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [proj1Id, 'Develop React Components', 'Translate Figma mockups into reusable React components using Vanilla CSS modules.', 'In Progress', 'High', user2Id, getRelativeDateString(2), adminId]);

      await dbRun(`
        INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [proj1Id, 'Setup Express API & SQLite', 'Create database schema, endpoints for project & task management, and authentication hooks.', 'In Review', 'High', adminId, getRelativeDateString(-1), adminId]);

      await dbRun(`
        INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [proj1Id, 'Optimize Image Loading Assets', 'Compress layout assets and configure webp fallbacks for quick rendering.', 'To Do', 'Low', null, getRelativeDateString(5), adminId]);

      // Project 2 Tasks (Mobile App)
      await dbRun(`
        INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [proj2Id, 'Establish REST API Contracts', 'Create OpenAPI spec for client-server integration.', 'Done', 'High', user2Id, getRelativeDateString(-5), adminId]);

      await dbRun(`
        INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [proj2Id, 'Implement Push Notification Engine', 'Setup Firebase cloud messaging credentials and client hook logic.', 'In Progress', 'Medium', user3Id, getRelativeDateString(1), adminId]);

      await dbRun(`
        INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [proj2Id, 'App Store Deployment Setup', 'Generate developer certificates and set up App Store Connect test pipelines.', 'To Do', 'High', null, getRelativeDateString(-2), adminId]); // Overdue!

      await dbRun(`
        INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [proj2Id, 'Build Profile Settings Panel', 'Enable users to upload avatars and modify notification preferences.', 'To Do', 'Low', user3Id, getRelativeDateString(4), adminId]);

      // Project 3 Tasks (Launch Campaign)
      await dbRun(`
        INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [proj3Id, 'Write Press Release Draft', 'Summarize key features and availability for media distribution.', 'Done', 'Medium', user1Id, getRelativeDateString(-2), adminId]);

      await dbRun(`
        INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [proj3Id, 'Configure Social Media Graphics', 'Create set of visual dimensions for Twitter, LinkedIn, and Instagram posts.', 'To Do', 'Low', user3Id, getRelativeDateString(3), adminId]);

      console.log('Seeding completed successfully.');
    }
  } catch (error) {
    console.error('Error during database initialization:', error);
    throw error;
  }
};

module.exports = {
  db,
  dbRun,
  dbAll,
  dbGet,
  initDb
};
