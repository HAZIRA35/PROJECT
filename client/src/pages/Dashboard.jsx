import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';

const Dashboard = () => {
  const { apiFetch, user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboardData = async () => {
    try {
      const res = await apiFetch('/api/dashboard');
      if (res.ok) {
        const dashboardData = await res.json();
        setData(dashboardData);
      } else {
        setError('Failed to fetch dashboard data.');
      }
    } catch (err) {
      console.error(err);
      setError('An error occurred while communicating with the server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const handleStatusChange = async (taskId, newStatus) => {
    try {
      const res = await apiFetch(`/api/tasks/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        // Refresh dashboard statistics to show immediate updates
        fetchDashboardData();
      } else {
        alert('Failed to update task status.');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating status.');
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', height: '80vh', alignItems: 'center', justifyContent: 'center' }}>
        <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ animation: 'spin 1s linear infinite' }}>
          <line x1="12" y1="2" x2="12" y2="6"></line>
          <line x1="12" y1="18" x2="12" y2="22"></line>
          <line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line>
          <line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line>
          <line x1="2" y1="12" x2="6" y2="12"></line>
          <line x1="18" y1="12" x2="22" y2="12"></line>
          <line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line>
          <line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line>
        </svg>
        <style>{`
          @keyframes spin { to { transform: rotate(360deg); } }
        `}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div className="auth-error" style={{ maxWidth: '600px', margin: '2rem auto' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <span>{error}</span>
      </div>
    );
  }

  const { stats, overdueTaskList, myTasks, statusBreakdown, priorityBreakdown } = data;

  // Calculate completion percentage
  const totalTasks = stats.totalTasks || 0;
  const completedTasks = stats.completedTasks || 0;
  const completionPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Donut values (stroke-dasharray)
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (completionPercentage / 100) * circumference;

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">Workspace Dashboard</h1>
          <p className="page-subtitle">Welcome back, {user.name}. Here is what's happening today.</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon primary">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
            </svg>
          </div>
          <div className="stat-info">
            <span className="stat-label">Active Projects</span>
            <span className="stat-value">{stats.totalProjects}</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon success">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
              <polyline points="22 4 12 14.01 9 11.01"></polyline>
            </svg>
          </div>
          <div className="stat-info">
            <span className="stat-label">Tasks Finished</span>
            <span className="stat-value">{stats.completedTasks} <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 500 }}>/ {stats.totalTasks}</span></span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon warning">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
              <circle cx="12" cy="7" r="4"></circle>
            </svg>
          </div>
          <div className="stat-info">
            <span className="stat-label">My Assigned Tasks</span>
            <span className="stat-value">{stats.myTasksCount}</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon danger">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
          </div>
          <div className="stat-info">
            <span className="stat-label">Overdue Tasks</span>
            <span className="stat-value" style={{ color: stats.overdueTasks > 0 ? 'var(--danger)' : 'inherit' }}>
              {stats.overdueTasks}
            </span>
          </div>
        </div>
      </div>

      {/* Visual Analytics */}
      <div className="dashboard-visuals">
        {/* Completion Ring Chart Card */}
        <div className="section-card">
          <h2 className="section-title">Task Completion Analysis</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-around', gap: '2rem', flexGrow: 1 }}>
            
            <div className="custom-donut">
              <svg width="150" height="150" className="donut-svg">
                <circle cx="75" cy="75" r={radius} className="donut-circle-bg" />
                <circle 
                  cx="75" 
                  cy="75" 
                  r={radius} 
                  className="donut-circle-val" 
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <div className="donut-text">
                <span className="donut-number">{completionPercentage}%</span>
                <span className="donut-label">Done</span>
              </div>
            </div>

            <div style={{ flexGrow: 1, maxWidth: '300px' }}>
              <div style={{ marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                  <span>Tasks Finished</span>
                  <span style={{ fontWeight: 600, color: 'var(--success)' }}>{completedTasks}</span>
                </div>
                <div className="progress-bar-bg">
                  <div className="progress-bar-fill" style={{ width: `${completionPercentage}%`, backgroundColor: 'var(--success)' }}></div>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'between', fontSize: '0.85rem', marginBottom: '0.35rem' }}>
                  <span>Tasks Remaining</span>
                  <span style={{ fontWeight: 600, color: 'var(--info)' }}>{stats.pendingTasks}</span>
                </div>
                <div className="progress-bar-bg">
                  <div className="progress-bar-fill" style={{ width: `${totalTasks > 0 ? (stats.pendingTasks / totalTasks) * 100 : 0}%`, backgroundColor: 'var(--info)' }}></div>
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* Priority Breakdown Card */}
        <div className="section-card">
          <h2 className="section-title">Priority Spread</h2>
          <div className="progress-list" style={{ justifyContent: 'center', flexGrow: 1 }}>
            <div className="progress-item">
              <div className="progress-label-group">
                <span className="progress-name">🔴 High Priority</span>
                <span className="progress-percent">{priorityBreakdown.High}</span>
              </div>
              <div className="progress-bar-bg">
                <div className="progress-bar-fill" style={{ width: `${totalTasks > 0 ? (priorityBreakdown.High / totalTasks) * 100 : 0}%`, backgroundColor: 'var(--danger)' }}></div>
              </div>
            </div>

            <div className="progress-item">
              <div className="progress-label-group">
                <span className="progress-name">🟡 Medium Priority</span>
                <span className="progress-percent">{priorityBreakdown.Medium}</span>
              </div>
              <div className="progress-bar-bg">
                <div className="progress-bar-fill" style={{ width: `${totalTasks > 0 ? (priorityBreakdown.Medium / totalTasks) * 100 : 0}%`, backgroundColor: 'var(--warning)' }}></div>
              </div>
            </div>

            <div className="progress-item">
              <div className="progress-label-group">
                <span className="progress-name">🟢 Low Priority</span>
                <span className="progress-percent">{priorityBreakdown.Low}</span>
              </div>
              <div className="progress-bar-bg">
                <div className="progress-bar-fill" style={{ width: `${totalTasks > 0 ? (priorityBreakdown.Low / totalTasks) * 100 : 0}%`, backgroundColor: 'var(--success)' }}></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Overdue Alert Table (Only shows if there are overdue tasks) */}
      {overdueTaskList.length > 0 && (
        <div className="section-card tasks-table-card" style={{ border: '1px solid var(--danger-border)', background: 'linear-gradient(to bottom, var(--danger-bg), var(--bg-glass))', marginBottom: '2rem' }}>
          <h2 className="section-title" style={{ color: '#f87171' }}>
            <span className="flex align-center gap-2">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
              </svg>
              Overdue Tasks Warning
            </span>
          </h2>
          <div style={{ overflowX: 'auto' }}>
            <table className="task-list-table">
              <thead>
                <tr>
                  <th>Task Title</th>
                  <th>Project Name</th>
                  <th>Due Date</th>
                  <th>Assignee</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {overdueTaskList.map(task => (
                  <tr key={task.id}>
                    <td>
                      <div className="task-row-title">{task.title}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Priority: {task.priority}</div>
                    </td>
                    <td className="task-row-project">{task.project_name}</td>
                    <td style={{ color: '#f87171', fontWeight: 600, fontSize: '0.9rem' }}>{task.due_date}</td>
                    <td>
                      <span className="task-assignee">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                          <circle cx="12" cy="7" r="4"></circle>
                        </svg>
                        {task.assignee_name || 'Unassigned'}
                      </span>
                    </td>
                    <td>
                      <select 
                        className="form-select" 
                        value={task.status} 
                        onChange={(e) => handleStatusChange(task.id, e.target.value)}
                        style={{ padding: '0.35rem 0.6rem', fontSize: '0.8rem', width: 'auto', borderRadius: '4px' }}
                      >
                        <option value="To Do">To Do</option>
                        <option value="In Progress">In Progress</option>
                        <option value="In Review">In Review</option>
                        <option value="Done">Done</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* My Tasks Table */}
      <div className="section-card tasks-table-card">
        <h2 className="section-title">My Assigned Tasks ({myTasks.length})</h2>
        {myTasks.length === 0 ? (
          <div className="no-tasks-msg">
            You do not have any tasks assigned to you currently. Click on "Projects" in the sidebar to browse projects and assign tasks.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="task-list-table">
              <thead>
                <tr>
                  <th>Task Details</th>
                  <th>Project Name</th>
                  <th>Due Date</th>
                  <th>Priority</th>
                  <th>Status Action</th>
                </tr>
              </thead>
              <tbody>
                {myTasks.map(task => {
                  const isOverdue = task.due_date && task.due_date < new Date().toISOString().split('T')[0] && task.status !== 'Done';
                  return (
                    <tr key={task.id}>
                      <td>
                        <div className="task-row-title">{task.title}</div>
                        {task.description && (
                          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.2rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '300px' }}>
                            {task.description}
                          </div>
                        )}
                      </td>
                      <td className="task-row-project">{task.project_name}</td>
                      <td style={{ color: isOverdue ? '#f87171' : 'inherit', fontWeight: isOverdue ? 600 : 'normal' }}>
                        {task.due_date || 'No due date'}
                        {isOverdue && <span style={{ fontSize: '0.75rem', marginLeft: '0.35rem', color: '#f87171' }}>(Overdue)</span>}
                      </td>
                      <td>
                        <span className={`badge ${
                          task.priority === 'High' ? 'badge-high' : task.priority === 'Medium' ? 'badge-medium' : 'badge-low'
                        }`}>
                          {task.priority}
                        </span>
                      </td>
                      <td>
                        <select 
                          className="form-select" 
                          value={task.status} 
                          onChange={(e) => handleStatusChange(task.id, e.target.value)}
                          style={{ padding: '0.4rem 0.8rem', fontSize: '0.85rem', width: '130px', borderRadius: '4px' }}
                        >
                          <option value="To Do">To Do</option>
                          <option value="In Progress">In Progress</option>
                          <option value="In Review">In Review</option>
                          <option value="Done">Done</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
