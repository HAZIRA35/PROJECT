import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProjectDetails = () => {
  const { id: projectId } = useParams();
  const navigate = useNavigate();
  const { apiFetch, user } = useAuth();

  const [project, setProject] = useState(null);
  const [allUsers, setAllUsers] = useState([]); // All users in the system (for member addition)
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  
  // Create Task Form State
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskPriority, setTaskPriority] = useState('Medium');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [taskSubmitting, setTaskSubmitting] = useState(false);

  // Edit Task / Detail Form State
  const [activeTask, setActiveTask] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editStatus, setEditStatus] = useState('');
  const [editPriority, setEditPriority] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editAssignee, setEditAssignee] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);

  // Add Member State
  const [selectedUserToAdd, setSelectedUserToAdd] = useState('');
  const [memberSubmitting, setMemberSubmitting] = useState(false);

  const fetchProjectDetails = async () => {
    try {
      const res = await apiFetch(`/api/projects/${projectId}`);
      if (res.ok) {
        const data = await res.json();
        setProject(data);
      } else {
        const errData = await res.json();
        setError(errData.message || 'Failed to load project.');
      }
    } catch (err) {
      console.error(err);
      setError('Error communicating with the server.');
    } finally {
      setLoading(false);
    }
  };

  const fetchAllUsers = async () => {
    try {
      const res = await apiFetch('/api/users');
      if (res.ok) {
        const data = await res.json();
        setAllUsers(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchProjectDetails();
    if (user.role === 'Admin') {
      fetchAllUsers();
    }
  }, [projectId]);

  // Project Actions (Admin Only)
  const handleDeleteProject = async () => {
    if (!window.confirm('Are you absolutely sure you want to delete this project? This will permanently delete all related tasks.')) {
      return;
    }

    try {
      const res = await apiFetch(`/api/projects/${projectId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        navigate('/projects');
      } else {
        alert('Failed to delete project.');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting project.');
    }
  };

  // Member Management (Admin Only)
  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!selectedUserToAdd) return;

    setMemberSubmitting(true);
    try {
      const res = await apiFetch(`/api/projects/${projectId}/members`, {
        method: 'POST',
        body: JSON.stringify({ userId: parseInt(selectedUserToAdd) }),
      });

      if (res.ok) {
        setSelectedUserToAdd('');
        fetchProjectDetails();
      } else {
        const errData = await res.json();
        alert(errData.message || 'Failed to add member.');
      }
    } catch (err) {
      console.error(err);
      alert('Error adding member.');
    } finally {
      setMemberSubmitting(false);
    }
  };

  const handleRemoveMember = async (userId) => {
    if (!window.confirm('Remove this member? They will be unassigned from all tasks in this project.')) {
      return;
    }

    try {
      const res = await apiFetch(`/api/projects/${projectId}/members/${userId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        fetchProjectDetails();
      } else {
        const errData = await res.json();
        alert(errData.message || 'Failed to remove member.');
      }
    } catch (err) {
      console.error(err);
      alert('Error removing member.');
    }
  };

  // Task Actions (Create)
  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!taskTitle) return;

    setTaskSubmitting(true);
    try {
      const res = await apiFetch(`/api/projects/${projectId}/tasks`, {
        method: 'POST',
        body: JSON.stringify({
          title: taskTitle,
          description: taskDesc,
          priority: taskPriority,
          due_date: taskDueDate || null,
          assigned_to: taskAssignee ? parseInt(taskAssignee) : null,
        }),
      });

      if (res.ok) {
        // Success
        setShowTaskModal(false);
        setTaskTitle('');
        setTaskDesc('');
        setTaskPriority('Medium');
        setTaskDueDate('');
        setTaskAssignee('');
        fetchProjectDetails(); // Refresh Kanban board
      } else {
        const errData = await res.json();
        alert(errData.message || 'Failed to create task.');
      }
    } catch (err) {
      console.error(err);
      alert('Error creating task.');
    } finally {
      setTaskSubmitting(false);
    }
  };

  // Task Actions (View details and populate edit fields)
  const handleOpenDetailModal = (task) => {
    setActiveTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description || '');
    setEditStatus(task.status);
    setEditPriority(task.priority);
    setEditDueDate(task.due_date || '');
    setEditAssignee(task.assigned_to ? task.assigned_to.toString() : '');
    setShowDetailModal(true);
  };

  // Task Actions (Save updates)
  const handleSaveTaskUpdates = async (e) => {
    e.preventDefault();
    setEditSubmitting(true);

    try {
      const res = await apiFetch(`/api/tasks/${activeTask.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editTitle,
          description: editDesc,
          status: editStatus,
          priority: editPriority,
          due_date: editDueDate || null,
          assigned_to: editAssignee ? parseInt(editAssignee) : null,
        }),
      });

      if (res.ok) {
        setShowDetailModal(false);
        fetchProjectDetails();
      } else {
        const errData = await res.json();
        alert(errData.message || 'Failed to update task.');
      }
    } catch (err) {
      console.error(err);
      alert('Error updating task.');
    } finally {
      setEditSubmitting(false);
    }
  };

  // Task Actions (Delete - Admin Only)
  const handleDeleteTask = async () => {
    if (!window.confirm('Delete this task permanently?')) return;

    try {
      const res = await apiFetch(`/api/tasks/${activeTask.id}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        setShowDetailModal(false);
        fetchProjectDetails();
      } else {
        alert('Failed to delete task.');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting task.');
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
        <span>{error}</span>
      </div>
    );
  }

  // Filter out users who are already members to populate the add member select dropdown
  const currentMemberIds = project.members.map(m => m.id);
  const potentialNewMembers = allUsers.filter(u => !currentMemberIds.includes(u.id));

  // Kanban tasks separation
  const columns = ['To Do', 'In Progress', 'In Review', 'Done'];
  const tasksByColumn = {
    'To Do': project.tasks.filter(t => t.status === 'To Do'),
    'In Progress': project.tasks.filter(t => t.status === 'In Progress'),
    'In Review': project.tasks.filter(t => t.status === 'In Review'),
    'Done': project.tasks.filter(t => t.status === 'Done'),
  };

  return (
    <div>
      {/* Page Header */}
      <div className="page-header" style={{ marginBottom: '1.5rem' }}>
        <div className="page-title-group">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <h1 className="page-title">{project.name}</h1>
          </div>
          <p className="page-subtitle" style={{ marginTop: '0.15rem' }}>Created by {project.creator_name || 'Admin'}</p>
        </div>

        <div className="flex gap-2">
          <button 
            className="btn btn-secondary btn-sm"
            onClick={() => navigate('/projects')}
            style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="19" y1="12" x2="5" y2="12"></line>
              <polyline points="12 19 5 12 12 5"></polyline>
            </svg>
            Back
          </button>
          
          {user.role === 'Admin' && (
            <button 
              className="btn btn-danger btn-sm"
              onClick={handleDeleteProject}
              style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              </svg>
              Delete Project
            </button>
          )}
        </div>
      </div>

      {/* Project Meta Metrics Row */}
      <div className="project-meta-bar">
        <div className="meta-item" style={{ flexGrow: 1, minWidth: '200px' }}>
          <span className="meta-label">Description</span>
          <span className="meta-value" style={{ color: 'var(--text-secondary)' }}>{project.description || 'No description provided.'}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Team Members</span>
          <span className="meta-value">{project.members.length}</span>
        </div>
        <div className="meta-item">
          <span className="meta-label">Active Tasks</span>
          <span className="meta-value">{project.tasks.filter(t => t.status !== 'Done').length} / {project.tasks.length}</span>
        </div>
      </div>

      {/* Main Details Grid split: Kanban (Left), Team (Right) */}
      <div className="project-detail-layout">
        {/* Kanban Board Container */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>Task Board</h2>
            
            <button 
              className="btn btn-primary btn-sm"
              onClick={() => setShowTaskModal(true)}
              style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <line x1="5" y1="12" x2="19" y2="12"></line>
              </svg>
              Add Task
            </button>
          </div>

          <div className="kanban-board">
            {columns.map((colName) => {
              const colTasks = tasksByColumn[colName] || [];
              return (
                <div key={colName} className="kanban-column">
                  <div className="kanban-column-header">
                    <span className="kanban-column-title">{colName}</span>
                    <span className="kanban-count">{colTasks.length}</span>
                  </div>
                  
                  <div className="kanban-cards-wrapper">
                    {colTasks.length === 0 ? (
                      <div className="no-tasks-msg" style={{ padding: '1.5rem 0.5rem', fontSize: '0.75rem' }}>
                        No tasks
                      </div>
                    ) : (
                      colTasks.map((task) => {
                        const isOverdue = task.due_date && task.due_date < new Date().toISOString().split('T')[0] && task.status !== 'Done';
                        return (
                          <div 
                            key={task.id} 
                            className="task-card"
                            onClick={() => handleOpenDetailModal(task)}
                          >
                            <div className="task-card-header">
                              <span className="task-card-title">{task.title}</span>
                              <span className={`badge ${
                                task.priority === 'High' ? 'badge-high' : task.priority === 'Medium' ? 'badge-medium' : 'badge-low'
                              }`} style={{ padding: '0.15rem 0.4rem', fontSize: '0.65rem' }}>
                                {task.priority}
                              </span>
                            </div>
                            
                            {task.description && (
                              <p className="task-card-desc">{task.description}</p>
                            )}

                            <div className="task-card-footer">
                              <span className="task-assignee" title={task.assignee_email || ''}>
                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                                  <circle cx="12" cy="7" r="4"></circle>
                                </svg>
                                {task.assignee_name ? task.assignee_name.split(' ')[0] : 'Unassigned'}
                              </span>

                              {task.due_date && (
                                <span className={`task-due ${isOverdue ? 'overdue' : ''}`}>
                                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                                    <line x1="16" y1="2" x2="16" y2="6"></line>
                                    <line x1="8" y1="2" x2="8" y2="6"></line>
                                    <line x1="3" y1="10" x2="21" y2="10"></line>
                                  </svg>
                                  {task.due_date.substring(5)} {/* Show mm-dd */}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Team Sidebar */}
        <div className="team-panel">
          <h3 style={{ fontSize: '1.05rem', fontWeight: 700, borderBottom: '1px solid rgba(255,255,255,0.04)', paddingBottom: '0.5rem' }}>
            Project Team
          </h3>
          
          <div className="team-list">
            {project.members.map((member) => (
              <div key={member.id} className="team-member-item">
                <div className="member-details">
                  <div className="avatar" style={{ width: '28px', height: '28px', fontSize: '0.75rem' }}>
                    {member.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2)}
                  </div>
                  <div className="member-meta">
                    <span className="member-name">{member.name}</span>
                    <span className="member-role">{member.role}</span>
                  </div>
                </div>

                {user.role === 'Admin' && project.members.length > 1 && (
                  <span 
                    className="remove-member-btn" 
                    onClick={() => handleRemoveMember(member.id)}
                    title="Remove from project"
                  >
                    &times;
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Add Team Member (Admin Only) */}
          {user.role === 'Admin' && (
            <form onSubmit={handleAddMember} style={{ marginTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.04)', paddingTop: '1rem' }}>
              <div className="form-group" style={{ marginBottom: '0.75rem' }}>
                <label className="form-label">Assign New Team Member</label>
                <select
                  className="form-select"
                  value={selectedUserToAdd}
                  onChange={(e) => setSelectedUserToAdd(e.target.value)}
                  style={{ padding: '0.5rem', fontSize: '0.85rem' }}
                >
                  <option value="">-- Choose User --</option>
                  {potentialNewMembers.map(u => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </div>
              <button 
                type="submit" 
                className="btn btn-secondary btn-sm w-full"
                disabled={memberSubmitting || !selectedUserToAdd}
              >
                {memberSubmitting ? 'Adding...' : 'Add to Team'}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* --- Create Task Modal --- */}
      {showTaskModal && (
        <div className="modal-overlay" onClick={() => setShowTaskModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Add Task</h2>
              <span className="modal-close" onClick={() => setShowTaskModal(false)}>&times;</span>
            </div>

            <form onSubmit={handleCreateTask}>
              <div className="form-group">
                <label className="form-label" htmlFor="taskTitle">Task Title</label>
                <input
                  id="taskTitle"
                  type="text"
                  className="form-input"
                  placeholder="Summarize the deliverable..."
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="taskDesc">Description</label>
                <textarea
                  id="taskDesc"
                  className="form-input"
                  placeholder="Provide step-by-step requirements..."
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  rows="3"
                  style={{ resize: 'none', fontFamily: 'inherit' }}
                />
              </div>

              <div className="form-group" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label className="form-label" htmlFor="taskPriority">Priority</label>
                  <select
                    id="taskPriority"
                    className="form-select"
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value)}
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>

                <div>
                  <label className="form-label" htmlFor="taskDueDate">Due Date</label>
                  <input
                    id="taskDueDate"
                    type="date"
                    className="form-input"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="taskAssignee">Assignee</label>
                <select
                  id="taskAssignee"
                  className="form-select"
                  value={taskAssignee}
                  onChange={(e) => setTaskAssignee(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {project.members.map(member => (
                    <option key={member.id} value={member.id}>{member.name}</option>
                  ))}
                </select>
              </div>

              <div className="modal-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowTaskModal(false)}
                >
                  Cancel
                </button>
                
                <button 
                  type="submit" 
                  className="btn btn-primary btn-sm"
                  disabled={taskSubmitting || !taskTitle}
                >
                  {taskSubmitting ? 'Creating...' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- View / Edit Task Details Modal --- */}
      {showDetailModal && activeTask && (
        <div className="modal-overlay" onClick={() => setShowDetailModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Task Details</h2>
              <span className="modal-close" onClick={() => setShowDetailModal(false)}>&times;</span>
            </div>

            <form onSubmit={handleSaveTaskUpdates}>
              <div className="form-group">
                <label className="form-label" htmlFor="editTitle">Task Title</label>
                <input
                  id="editTitle"
                  type="text"
                  className="form-input"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="editDesc">Description</label>
                <textarea
                  id="editDesc"
                  className="form-input"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  rows="3"
                  style={{ resize: 'none', fontFamily: 'inherit' }}
                />
              </div>

              <div className="form-group" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label className="form-label" htmlFor="editStatus">Status</label>
                  <select
                    id="editStatus"
                    className="form-select"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                  >
                    <option value="To Do">To Do</option>
                    <option value="In Progress">In Progress</option>
                    <option value="In Review">In Review</option>
                    <option value="Done">Done</option>
                  </select>
                </div>

                <div>
                  <label className="form-label" htmlFor="editPriority">Priority</label>
                  <select
                    id="editPriority"
                    className="form-select"
                    value={editPriority}
                    onChange={(e) => setEditPriority(e.target.value)}
                  >
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </div>
              </div>

              <div className="form-group" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label className="form-label" htmlFor="editDueDate">Due Date</label>
                  <input
                    id="editDueDate"
                    type="date"
                    className="form-input"
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
                  />
                </div>

                <div>
                  <label className="form-label" htmlFor="editAssignee">Assignee</label>
                  <select
                    id="editAssignee"
                    className="form-select"
                    value={editAssignee}
                    onChange={(e) => setEditAssignee(e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {project.members.map(member => (
                      <option key={member.id} value={member.id}>{member.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="modal-actions" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                {user.role === 'Admin' ? (
                  <button 
                    type="button" 
                    className="btn btn-danger btn-sm"
                    onClick={handleDeleteTask}
                    style={{ padding: '0.5rem 0.75rem' }}
                  >
                    Delete Task
                  </button>
                ) : (
                  <div /> /* Spacer for layout */
                )}

                <div className="flex gap-2">
                  <button 
                    type="button" 
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowDetailModal(false)}
                  >
                    Close
                  </button>
                  
                  <button 
                    type="submit" 
                    className="btn btn-primary btn-sm"
                    disabled={editSubmitting || !editTitle}
                  >
                    {editSubmitting ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProjectDetails;
