const express = require('express');
const cors = require('cors');
const path = require('path');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { initDb, dbRun, dbAll, dbGet } = require('./db');
const { authenticateToken, requireRole, JWT_SECRET } = require('./middleware');

const app = express();
const PORT = process.env.PORT || 5005;

// Middleware
app.use(cors());
app.use(express.json());

// API Routes

// --- Authentication Endpoints ---

// Register a new user
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required.' });
  }

  const userRole = role === 'Admin' ? 'Admin' : 'Member';

  try {
    // Check if user already exists
    const existingUser = await dbGet('SELECT id FROM users WHERE email = ?', [email]);
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists.' });
    }

    // Hash password
    const hashedPassword = bcrypt.hashSync(password, 10);

    // Insert user
    const result = await dbRun(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
      [name, email, hashedPassword, userRole]
    );

    const userId = result.lastID;
    
    // Generate JWT
    const token = jwt.sign(
      { id: userId, name, email, role: userRole },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.status(201).json({
      token,
      user: { id: userId, name, email, role: userRole }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Error registering user.' });
  }
});

// Login user
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required.' });
  }

  try {
    const user = await dbGet('SELECT * FROM users WHERE email = ?', [email]);
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = bcrypt.compareSync(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    // Generate JWT
    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Error logging in.' });
  }
});

// Get current user info
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const user = await dbGet('SELECT id, name, email, role, created_at FROM users WHERE id = ?', [req.user.id]);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }
    res.json(user);
  } catch (error) {
    console.error('Get me error:', error);
    res.status(500).json({ message: 'Error fetching user data.' });
  }
});

// --- User Directory ---
app.get('/api/users', authenticateToken, async (req, res) => {
  try {
    const users = await dbAll('SELECT id, name, email, role FROM users ORDER BY name ASC');
    res.json(users);
  } catch (error) {
    console.error('List users error:', error);
    res.status(500).json({ message: 'Error listing users.' });
  }
});

// --- Projects Endpoints ---

// Get all projects for logged-in user (Admins get all projects)
app.get('/api/projects', authenticateToken, async (req, res) => {
  try {
    let projects;
    if (req.user.role === 'Admin') {
      projects = await dbAll(`
        SELECT p.*, u.name as creator_name,
        (SELECT COUNT(*) FROM project_members WHERE project_id = p.id) as members_count,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as tasks_count
        FROM projects p
        LEFT JOIN users u ON p.created_by = u.id
        ORDER BY p.created_at DESC
      `);
    } else {
      projects = await dbAll(`
        SELECT p.*, u.name as creator_name,
        (SELECT COUNT(*) FROM project_members WHERE project_id = p.id) as members_count,
        (SELECT COUNT(*) FROM tasks WHERE project_id = p.id) as tasks_count
        FROM projects p
        JOIN project_members pm ON p.id = pm.project_id
        LEFT JOIN users u ON p.created_by = u.id
        WHERE pm.user_id = ?
        ORDER BY p.created_at DESC
      `, [req.user.id]);
    }
    res.json(projects);
  } catch (error) {
    console.error('Get projects error:', error);
    res.status(500).json({ message: 'Error fetching projects.' });
  }
});

// Create a new project (Admin Only)
app.post('/api/projects', authenticateToken, requireRole('Admin'), async (req, res) => {
  const { name, description } = req.body;

  if (!name) {
    return res.status(400).json({ message: 'Project name is required.' });
  }

  try {
    // Insert project
    const result = await dbRun(
      'INSERT INTO projects (name, description, created_by) VALUES (?, ?, ?)',
      [name, description, req.user.id]
    );
    const projectId = result.lastID;

    // Admin who creates the project is automatically added as a member
    await dbRun(
      'INSERT INTO project_members (project_id, user_id) VALUES (?, ?)',
      [projectId, req.user.id]
    );

    const project = await dbGet('SELECT * FROM projects WHERE id = ?', [projectId]);
    res.status(201).json(project);
  } catch (error) {
    console.error('Create project error:', error);
    res.status(500).json({ message: 'Error creating project.' });
  }
});

// Get detailed project metrics, tasks, and team members
app.get('/api/projects/:id', authenticateToken, async (req, res) => {
  const projectId = req.params.id;

  try {
    // Check membership (Admins bypass check)
    if (req.user.role !== 'Admin') {
      const membership = await dbGet(
        'SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?',
        [projectId, req.user.id]
      );
      if (!membership) {
        return res.status(403).json({ message: 'Access denied: You are not a member of this project.' });
      }
    }

    // Get project info
    const project = await dbGet(`
      SELECT p.*, u.name as creator_name 
      FROM projects p
      LEFT JOIN users u ON p.created_by = u.id
      WHERE p.id = ?
    `, [projectId]);

    if (!project) {
      return res.status(404).json({ message: 'Project not found.' });
    }

    // Get members
    const members = await dbAll(`
      SELECT u.id, u.name, u.email, u.role
      FROM users u
      JOIN project_members pm ON u.id = pm.user_id
      WHERE pm.project_id = ?
      ORDER BY u.name ASC
    `, [projectId]);

    // Get tasks
    const tasks = await dbAll(`
      SELECT t.*, u.name as assignee_name, u.email as assignee_email
      FROM tasks t
      LEFT JOIN users u ON t.assigned_to = u.id
      WHERE t.project_id = ?
      ORDER BY t.created_at DESC
    `, [projectId]);

    res.json({
      ...project,
      members,
      tasks
    });
  } catch (error) {
    console.error('Get project detail error:', error);
    res.status(500).json({ message: 'Error fetching project details.' });
  }
});

// Delete a project (Admin Only)
app.delete('/api/projects/:id', authenticateToken, requireRole('Admin'), async (req, res) => {
  const projectId = req.params.id;
  try {
    const result = await dbRun('DELETE FROM projects WHERE id = ?', [projectId]);
    if (result.changes === 0) {
      return res.status(404).json({ message: 'Project not found.' });
    }
    res.json({ message: 'Project and all related tasks deleted successfully.' });
  } catch (error) {
    console.error('Delete project error:', error);
    res.status(500).json({ message: 'Error deleting project.' });
  }
});

// Add member to project (Admin Only)
app.post('/api/projects/:id/members', authenticateToken, requireRole('Admin'), async (req, res) => {
  const projectId = req.params.id;
  const { userId } = req.body;

  if (!userId) {
    return res.status(400).json({ message: 'User ID is required.' });
  }

  try {
    // Check if user exists
    const user = await dbGet('SELECT id FROM users WHERE id = ?', [userId]);
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    // Check if project exists
    const project = await dbGet('SELECT id FROM projects WHERE id = ?', [projectId]);
    if (!project) {
      return res.status(404).json({ message: 'Project not found.' });
    }

    // Check if already a member
    const existing = await dbGet(
      'SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?',
      [projectId, userId]
    );
    if (existing) {
      return res.status(400).json({ message: 'User is already a member of this project.' });
    }

    // Insert membership
    await dbRun(
      'INSERT INTO project_members (project_id, user_id) VALUES (?, ?)',
      [projectId, userId]
    );

    res.status(201).json({ message: 'Member added successfully.' });
  } catch (error) {
    console.error('Add member error:', error);
    res.status(500).json({ message: 'Error adding member to project.' });
  }
});

// Remove member from project (Admin Only)
app.delete('/api/projects/:id/members/:userId', authenticateToken, requireRole('Admin'), async (req, res) => {
  const projectId = req.params.id;
  const userId = req.params.userId;

  try {
    const result = await dbRun(
      'DELETE FROM project_members WHERE project_id = ? AND user_id = ?',
      [projectId, userId]
    );

    if (result.changes === 0) {
      return res.status(404).json({ message: 'Membership not found.' });
    }

    // Unassign tasks of this user in this project
    await dbRun(
      'UPDATE tasks SET assigned_to = NULL WHERE project_id = ? AND assigned_to = ?',
      [projectId, userId]
    );

    res.json({ message: 'Member removed and tasks unassigned successfully.' });
  } catch (error) {
    console.error('Remove member error:', error);
    res.status(500).json({ message: 'Error removing member.' });
  }
});

// --- Tasks Endpoints ---

// Create task in a project (Any member of project or Admin can create)
app.post('/api/projects/:id/tasks', authenticateToken, async (req, res) => {
  const projectId = req.params.id;
  const { title, description, priority, due_date, assigned_to } = req.body;

  if (!title) {
    return res.status(400).json({ message: 'Task title is required.' });
  }

  try {
    // Check permission (Admin or project member)
    if (req.user.role !== 'Admin') {
      const membership = await dbGet(
        'SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?',
        [projectId, req.user.id]
      );
      if (!membership) {
        return res.status(403).json({ message: 'Access denied: You are not a member of this project.' });
      }
    }

    // Validate assignee if provided
    let assigneeId = assigned_to || null;
    if (assigneeId) {
      const isMember = await dbGet(
        'SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?',
        [projectId, assigneeId]
      );
      if (!isMember) {
        return res.status(400).json({ message: 'Assignee must be a member of this project.' });
      }
    }

    const taskPriority = priority || 'Medium';
    const taskDueDate = due_date || null;

    const result = await dbRun(
      `INSERT INTO tasks (project_id, title, description, status, priority, assigned_to, due_date, created_by)
       VALUES (?, ?, ?, 'To Do', ?, ?, ?, ?)`,
      [projectId, title, description, taskPriority, assigneeId, taskDueDate, req.user.id]
    );

    const task = await dbGet(`
      SELECT t.*, u.name as assignee_name 
      FROM tasks t 
      LEFT JOIN users u ON t.assigned_to = u.id 
      WHERE t.id = ?
    `, [result.lastID]);

    res.status(201).json(task);
  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({ message: 'Error creating task.' });
  }
});

// Update task (Any project member can edit task details, move status, or assign)
app.put('/api/tasks/:id', authenticateToken, async (req, res) => {
  const taskId = req.params.id;
  const { title, description, status, priority, assigned_to, due_date } = req.body;

  try {
    // Find task
    const task = await dbGet('SELECT * FROM tasks WHERE id = ?', [taskId]);
    if (!task) {
      return res.status(404).json({ message: 'Task not found.' });
    }

    // Check project membership (Admins bypass check)
    if (req.user.role !== 'Admin') {
      const membership = await dbGet(
        'SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?',
        [task.project_id, req.user.id]
      );
      if (!membership) {
        return res.status(403).json({ message: 'Access denied: You are not a member of the project for this task.' });
      }
    }

    // Validate assignee if being changed
    let assigneeId = task.assigned_to;
    if (assigned_to !== undefined) {
      assigneeId = assigned_to || null;
      if (assigneeId) {
        const isMember = await dbGet(
          'SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?',
          [task.project_id, assigneeId]
        );
        if (!isMember) {
          return res.status(400).json({ message: 'Assignee must be a member of the project.' });
        }
      }
    }

    const finalTitle = title !== undefined ? title : task.title;
    const finalDescription = description !== undefined ? description : task.description;
    const finalStatus = status !== undefined ? status : task.status;
    const finalPriority = priority !== undefined ? priority : task.priority;
    const finalDueDate = due_date !== undefined ? due_date : task.due_date;

    await dbRun(
      `UPDATE tasks 
       SET title = ?, description = ?, status = ?, priority = ?, assigned_to = ?, due_date = ?
       WHERE id = ?`,
      [finalTitle, finalDescription, finalStatus, finalPriority, assigneeId, finalDueDate, taskId]
    );

    const updatedTask = await dbGet(`
      SELECT t.*, u.name as assignee_name 
      FROM tasks t 
      LEFT JOIN users u ON t.assigned_to = u.id 
      WHERE t.id = ?
    `, [taskId]);

    res.json(updatedTask);
  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({ message: 'Error updating task.' });
  }
});

// Delete task (Admin Only)
app.delete('/api/tasks/:id', authenticateToken, requireRole('Admin'), async (req, res) => {
  const taskId = req.params.id;

  try {
    const result = await dbRun('DELETE FROM tasks WHERE id = ?', [taskId]);
    if (result.changes === 0) {
      return res.status(404).json({ message: 'Task not found.' });
    }
    res.json({ message: 'Task deleted successfully.' });
  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({ message: 'Error deleting task.' });
  }
});

// --- Dashboard Aggregations ---
app.get('/api/dashboard', authenticateToken, async (req, res) => {
  const userId = req.user.id;
  const today = new Date().toISOString().split('T')[0];

  try {
    let projectsList;
    if (req.user.role === 'Admin') {
      projectsList = await dbAll('SELECT id FROM projects');
    } else {
      projectsList = await dbAll('SELECT project_id as id FROM project_members WHERE user_id = ?', [userId]);
    }

    const projectIds = projectsList.map(p => p.id);

    if (projectIds.length === 0) {
      // Empty dashboard response
      return res.json({
        stats: {
          totalProjects: 0,
          totalTasks: 0,
          myTasksCount: 0,
          completedTasks: 0,
          pendingTasks: 0,
          overdueTasks: 0
        },
        overdueTaskList: [],
        myTasks: [],
        statusBreakdown: { 'To Do': 0, 'In Progress': 0, 'In Review': 0, 'Done': 0 },
        priorityBreakdown: { 'Low': 0, 'Medium': 0, 'High': 0 }
      });
    }

    // Projects count
    const totalProjects = projectIds.length;

    // SQL placeholder formatting
    const placeholders = projectIds.map(() => '?').join(',');

    // Total tasks in user's projects
    const totalTasksRow = await dbGet(
      `SELECT COUNT(*) as count FROM tasks WHERE project_id IN (${placeholders})`,
      projectIds
    );
    const totalTasks = totalTasksRow.count;

    // Completed tasks in user's projects
    const completedTasksRow = await dbGet(
      `SELECT COUNT(*) as count FROM tasks WHERE project_id IN (${placeholders}) AND status = 'Done'`,
      projectIds
    );
    const completedTasks = completedTasksRow.count;

    // Pending tasks
    const pendingTasks = totalTasks - completedTasks;

    // My tasks (assigned to me)
    const myTasks = await dbAll(
      `SELECT t.*, p.name as project_name 
       FROM tasks t 
       JOIN projects p ON t.project_id = p.id
       WHERE t.assigned_to = ? AND t.project_id IN (${placeholders})
       ORDER BY t.due_date ASC`,
      [userId, ...projectIds]
    );
    const myTasksCount = myTasks.length;

    // Overdue tasks in user's projects (status != 'Done' and due_date < today)
    const overdueTasksRow = await dbGet(
      `SELECT COUNT(*) as count FROM tasks 
       WHERE project_id IN (${placeholders}) 
       AND status != 'Done' 
       AND due_date IS NOT NULL 
       AND due_date < ?`,
      [...projectIds, today]
    );
    const overdueTasks = overdueTasksRow.count;

    // Overdue task details list
    const overdueTaskList = await dbAll(
      `SELECT t.*, p.name as project_name, u.name as assignee_name 
       FROM tasks t 
       JOIN projects p ON t.project_id = p.id
       LEFT JOIN users u ON t.assigned_to = u.id
       WHERE t.project_id IN (${placeholders})
       AND t.status != 'Done'
       AND t.due_date IS NOT NULL
       AND t.due_date < ?
       ORDER BY t.due_date ASC`,
      [...projectIds, today]
    );

    // Status breakdown in user's projects
    const statusRows = await dbAll(
      `SELECT status, COUNT(*) as count FROM tasks WHERE project_id IN (${placeholders}) GROUP BY status`,
      projectIds
    );
    const statusBreakdown = { 'To Do': 0, 'In Progress': 0, 'In Review': 0, 'Done': 0 };
    statusRows.forEach(row => {
      if (statusBreakdown[row.status] !== undefined) {
        statusBreakdown[row.status] = row.count;
      }
    });

    // Priority breakdown in user's projects
    const priorityRows = await dbAll(
      `SELECT priority, COUNT(*) as count FROM tasks WHERE project_id IN (${placeholders}) GROUP BY priority`,
      projectIds
    );
    const priorityBreakdown = { 'Low': 0, 'Medium': 0, 'High': 0 };
    priorityRows.forEach(row => {
      if (priorityBreakdown[row.priority] !== undefined) {
        priorityBreakdown[row.priority] = row.count;
      }
    });

    res.json({
      stats: {
        totalProjects,
        totalTasks,
        myTasksCount,
        completedTasks,
        pendingTasks,
        overdueTasks
      },
      overdueTaskList,
      myTasks,
      statusBreakdown,
      priorityBreakdown
    });
  } catch (error) {
    console.error('Dashboard aggregation error:', error);
    res.status(500).json({ message: 'Error compiling dashboard statistics.' });
  }
});


// Serve static assets from compiled frontend in production
app.use(express.static(path.join(__dirname, 'client/dist')));

// SPA route support (catch-all)
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'client/dist/index.html'));
});

// Initialize database and start server
const startServer = async () => {
  try {
    await initDb();
    console.log('Database initialized successfully.');
    
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error('Fatal error starting server:', error);
    process.exit(1);
  }
};

startServer();
