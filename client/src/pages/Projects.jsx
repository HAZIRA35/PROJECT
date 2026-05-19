import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const Projects = () => {
  const { apiFetch, user } = useAuth();
  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjDesc, setNewProjDesc] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchProjects = async () => {
    try {
      const res = await apiFetch('/api/projects');
      if (res.ok) {
        const data = await res.json();
        setProjects(data);
      } else {
        setError('Failed to fetch projects.');
      }
    } catch (err) {
      console.error(err);
      setError('Error communicating with the server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    if (!newProjName) return;

    setSubmitting(true);
    try {
      const res = await apiFetch('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          name: newProjName,
          description: newProjDesc,
        }),
      });

      if (res.ok) {
        // Success
        setShowModal(false);
        setNewProjName('');
        setNewProjDesc('');
        fetchProjects(); // Refresh list
      } else {
        const errData = await res.json();
        alert(errData.message || 'Failed to create project.');
      }
    } catch (err) {
      console.error(err);
      alert('Error creating project.');
    } finally {
      setSubmitting(false);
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

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1 className="page-title">Projects</h1>
          <p className="page-subtitle">Manage workspace initiatives, coordinate team members, and monitor progress.</p>
        </div>
        
        {user.role === 'Admin' && (
          <button 
            className="btn btn-primary btn-sm" 
            onClick={() => setShowModal(true)}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19"></line>
              <line x1="5" y1="12" x2="19" y2="12"></line>
            </svg>
            Create Project
          </button>
        )}
      </div>

      {error && (
        <div className="auth-error" style={{ maxWidth: '600px', margin: '1rem 0' }}>
          <span>{error}</span>
        </div>
      )}

      {projects.length === 0 ? (
        <div className="no-tasks-msg" style={{ padding: '4rem 2rem', fontSize: '1rem' }}>
          {user.role === 'Admin' 
            ? 'No projects created yet. Click "Create Project" to set up your first active project workspace.' 
            : 'You are not assigned to any projects currently. Contact an Administrator to join a project team.'
          }
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => (
            <div 
              key={project.id} 
              className="project-card"
              onClick={() => navigate(`/projects/${project.id}`)}
            >
              <div className="project-card-header">
                <h3 className="project-card-title">{project.name}</h3>
              </div>
              
              {project.description ? (
                <p className="project-card-desc">{project.description}</p>
              ) : (
                <p className="project-card-desc" style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>No description provided.</p>
              )}

              <div className="project-card-stats">
                <div className="project-stat">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                    <circle cx="9" cy="7" r="4"></circle>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
                  </svg>
                  <span>{project.members_count} members</span>
                </div>

                <div className="project-stat">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M9 11l3 3L22 4"></path>
                    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path>
                  </svg>
                  <span>{project.tasks_count} tasks</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Project Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Create New Project</h2>
              <span className="modal-close" onClick={() => setShowModal(false)}>&times;</span>
            </div>
            
            <form onSubmit={handleCreateProject}>
              <div className="form-group">
                <label className="form-label" htmlFor="projName">Project Name</label>
                <input
                  id="projName"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Website Redesign"
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="projDesc">Description (Optional)</label>
                <textarea
                  id="projDesc"
                  className="form-input"
                  placeholder="Enter a brief summary of the goals and deliverables..."
                  value={newProjDesc}
                  onChange={(e) => setNewProjDesc(e.target.value)}
                  rows="4"
                  style={{ resize: 'none', fontFamily: 'inherit' }}
                />
              </div>

              <div className="modal-actions">
                <button 
                  type="button" 
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowModal(false)}
                >
                  Cancel
                </button>
                
                <button 
                  type="submit" 
                  className="btn btn-primary btn-sm"
                  disabled={submitting || !newProjName}
                >
                  {submitting ? 'Creating...' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Projects;
