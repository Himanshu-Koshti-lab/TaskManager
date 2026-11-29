import { useState, useEffect, useCallback, useMemo } from 'react'
import './App.css'
import ConfirmModal from './ConfirmModal'

const API_BASE = '/api'

function App() {
  const [todos, setTodos] = useState([])
  const [newTodo, setNewTodo] = useState({ title: '', description: '' })
  const [editingTodo, setEditingTodo] = useState(null)
  const [editForm, setEditForm] = useState({ title: '', description: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [stats, setStats] = useState({ total: 0, completed: 0, pending: 0 })
  const [confirmDialog, setConfirmDialog] = useState(null) // { title, message, confirmLabel, onConfirm }

  useEffect(() => { loadTodos(); loadStats() }, [])

  const loadTodos = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/todos`)
      if (!res.ok) throw new Error('Failed to load todos')
      setTodos(await res.json())
      setError(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  const loadStats = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/todos/stats`)
      if (res.ok) setStats(await res.json())
    } catch (e) { console.error(e) }
  }, [])

  const createTodo = useCallback(async () => {
    if (!newTodo.title.trim()) return
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/todos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newTodo),
      })
      if (!res.ok) throw new Error('Failed to create todo')
      const created = await res.json()
      setTodos(prev => [...prev, created])
      setNewTodo({ title: '', description: '' })
      loadStats()
      setError(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [newTodo, loadStats])

  const updateTodo = useCallback(async (id, data) => {
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/todos/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (!res.ok) throw new Error('Failed to update todo')
      const updated = await res.json()
      setTodos(prev => prev.map(t => t.id === id ? updated : t))
      setEditingTodo(null)
      setEditForm({ title: '', description: '' })
      loadStats()
      setError(null)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [loadStats])

  const toggleTodo = useCallback(async (id) => {
    try {
      const res = await fetch(`${API_BASE}/todos/${id}/toggle`, { method: 'PATCH' })
      if (!res.ok) throw new Error('Failed to toggle todo')
      setTodos(prev => prev.map(t => t.id === id ? { ...t, completed: !t.completed } : t))
      loadStats()
    } catch (e) { setError(e.message) }
  }, [loadStats])

  const deleteTodo = useCallback(async (id) => {
    try {
      const res = await fetch(`${API_BASE}/todos/${id}`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete todo')
      setTodos(prev => prev.filter(t => t.id !== id))
      loadStats()
      setError(null)
    } catch (e) { setError(e.message) }
  }, [loadStats])

  const deleteCompletedTodos = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/todos/completed`, { method: 'DELETE' })
      if (!res.ok) throw new Error('Failed to delete completed todos')
      setTodos(prev => prev.filter(t => !t.completed))
      loadStats()
      setError(null)
    } catch (e) { setError(e.message) }
  }, [loadStats])

  const searchTodos = useCallback(async (term) => {
    if (!term.trim()) { loadTodos(); return }
    try {
      const res = await fetch(`${API_BASE}/todos/search?title=${encodeURIComponent(term)}`)
      if (!res.ok) throw new Error('Failed to search')
      setTodos(await res.json())
    } catch (e) { setError(e.message) }
  }, [loadTodos])

  const filteredTodos = useMemo(() => {
    if (filter === 'pending')   return todos.filter(t => !t.completed)
    if (filter === 'completed') return todos.filter(t =>  t.completed)
    return todos
  }, [todos, filter])

  const startEditing  = (todo) => { setEditingTodo(todo.id); setEditForm({ title: todo.title, description: todo.description ?? '' }) }
  const cancelEditing = ()     => { setEditingTodo(null); setEditForm({ title: '', description: '' }) }
  const saveEdit      = ()     => {
    if (!editForm.title.trim()) return
    const current = todos.find(t => t.id === editingTodo)
    updateTodo(editingTodo, { ...editForm, completed: current?.completed ?? false })
  }

  const requestDeleteTodo = (todo) => setConfirmDialog({
    title: 'Delete task?',
    message: <>“<strong>{todo.title}</strong>” will be permanently deleted.</>,
    confirmLabel: 'Delete',
    onConfirm: async () => { await deleteTodo(todo.id); setConfirmDialog(null) },
  })

  const requestClearCompleted = () => setConfirmDialog({
    title: 'Clear completed tasks?',
    message: `${stats.completed} completed task${stats.completed !== 1 ? 's' : ''} will be permanently deleted.`,
    confirmLabel: 'Clear done',
    onConfirm: async () => { await deleteCompletedTodos(); setConfirmDialog(null) },
  })

  const handleSearch = (e) => { setSearchTerm(e.target.value); searchTodos(e.target.value) }

  return (
    <div className="dashboard">

      {/* ── HEADER ── */}
      <header className="dash-header">
        <div className="dash-title-block">
          <span className="dash-title">📝 Todo Dashboard</span>
          <span className="dash-subtitle">Full-stack CRUD · React 19 + Spring Boot</span>
        </div>
        <span className="dash-badge">Full-Stack</span>
      </header>

      {/* ── ERROR ── */}
      {error && (
        <div className="error-banner">
          <span>⚠ {error}</span>
          <button className="btn btn-danger btn-sm" onClick={() => setError(null)}>Dismiss</button>
        </div>
      )}

      {/* ── STATS ── */}
      <div className="stats-row">
        <div className="stat-card">
          <span className="stat-value total">{stats.total}</span>
          <span className="stat-label">Total</span>
        </div>
        <div className="stat-card">
          <span className="stat-value pending">{stats.pending}</span>
          <span className="stat-label">Pending</span>
        </div>
        <div className="stat-card">
          <span className="stat-value done">{stats.completed}</span>
          <span className="stat-label">Done</span>
        </div>
      </div>

      {/* ── ADD TODO ── */}
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">New Task</span>
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="todo-title">Title</label>
          <input
            id="todo-title"
            type="text"
            className="form-input"
            placeholder="What needs to be done?"
            value={newTodo.title}
            onChange={e => setNewTodo(prev => ({ ...prev, title: e.target.value }))}
            onKeyDown={e => e.key === 'Enter' && createTodo()}
          />
        </div>
        <div className="form-group">
          <label className="form-label" htmlFor="todo-desc">Description <span style={{color:'var(--text-3)',fontWeight:400}}>(optional)</span></label>
          <textarea
            id="todo-desc"
            className="form-textarea"
            placeholder="Add a description..."
            value={newTodo.description}
            onChange={e => setNewTodo(prev => ({ ...prev, description: e.target.value }))}
          />
        </div>
        <button
          className="btn btn-primary"
          onClick={createTodo}
          disabled={loading || !newTodo.title.trim()}
        >
          {loading ? 'Adding…' : '+ Add Task'}
        </button>
      </div>

      {/* ── SEARCH + FILTER ── */}
      <div className="panel">
        <div className="toolbar">
          <input
            type="text"
            className="form-input"
            placeholder="🔍  Search tasks…"
            value={searchTerm}
            onChange={handleSearch}
            style={{ flex: 1 }}
          />
          <div className="filter-tabs">
            <button className={`filter-tab ${filter === 'all'       ? 'active' : ''}`} onClick={() => setFilter('all')}>
              All&nbsp;<span style={{opacity:0.6}}>({stats.total})</span>
            </button>
            <button className={`filter-tab ${filter === 'pending'   ? 'active' : ''}`} onClick={() => setFilter('pending')}>
              Pending&nbsp;<span style={{opacity:0.6}}>({stats.pending})</span>
            </button>
            <button className={`filter-tab ${filter === 'completed' ? 'active' : ''}`} onClick={() => setFilter('completed')}>
              Done&nbsp;<span style={{opacity:0.6}}>({stats.completed})</span>
            </button>
          </div>
          {stats.completed > 0 && (
            <button className="btn btn-danger btn-sm" onClick={requestClearCompleted}>
              Clear done
            </button>
          )}
        </div>
      </div>

      {/* ── TODO LIST ── */}
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">Tasks</span>
          <span style={{fontSize:'12px',color:'var(--text-3)'}}>{filteredTodos.length} item{filteredTodos.length !== 1 ? 's' : ''}</span>
        </div>

        {loading && todos.length === 0 && (
          <div className="loading-row">Loading tasks…</div>
        )}

        {filteredTodos.length === 0 && !loading && (
          <div className="empty-state">
            <div className="empty-icon">✓</div>
            <p>
              {filter === 'all'       ? 'No tasks yet — add one above!' :
               filter === 'pending'   ? 'No pending tasks!' :
                                        'No completed tasks yet.'}
            </p>
          </div>
        )}

        <div className="todo-list">
          {filteredTodos.map(todo => (
            <div key={todo.id} className={`todo-item ${todo.completed ? 'is-completed' : ''}`}>

              {editingTodo === todo.id ? (
                /* ── EDIT MODE ── */
                <div className="edit-form">
                  <input
                    type="text"
                    className="form-input"
                    value={editForm.title}
                    onChange={e => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                    onKeyDown={e => e.key === 'Enter' && saveEdit()}
                    autoFocus
                  />
                  <textarea
                    className="form-textarea"
                    value={editForm.description}
                    onChange={e => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Description (optional)"
                  />
                  <div className="edit-actions">
                    <button className="btn btn-success btn-sm" onClick={saveEdit}>Save</button>
                    <button className="btn btn-ghost   btn-sm" onClick={cancelEditing}>Cancel</button>
                  </div>
                </div>
              ) : (
                /* ── VIEW MODE ── */
                <>
                  <input
                    type="checkbox"
                    className="todo-checkbox"
                    checked={todo.completed}
                    onChange={() => toggleTodo(todo.id)}
                  />
                  <div className="todo-body">
                    <div className="todo-title">{todo.title}</div>
                    {todo.description && <div className="todo-desc">{todo.description}</div>}
                    <div className="todo-meta">
                      Created {new Date(todo.createdAt).toLocaleDateString()}
                      {todo.updatedAt && ` · Updated ${new Date(todo.updatedAt).toLocaleDateString()}`}
                    </div>
                  </div>
                  <div className="todo-actions">
                    <button className="btn btn-warning btn-icon btn-sm" title="Edit"   onClick={() => startEditing(todo)}>✏️</button>
                    <button className="btn btn-danger  btn-icon btn-sm" title="Delete" onClick={() => requestDeleteTodo(todo)}>🗑️</button>
                  </div>
                </>
              )}

            </div>
          ))}
        </div>
      </div>

      {/* ── FOOTER ── */}
      <footer className="dash-footer">
        <p>Built with React 19 · Vite · Spring Boot 4</p>
        <div className="footer-links">
          <a href="/swagger-ui.html" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">API Docs</a>
          <a href="/h2-console"      target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">Database</a>
          <a href="/actuator"        target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">Actuator</a>
        </div>
      </footer>

      {confirmDialog && (
        <ConfirmModal
          {...confirmDialog}
          onCancel={() => setConfirmDialog(null)}
        />
      )}

    </div>
  )
}


export default App
