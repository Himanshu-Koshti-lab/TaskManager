import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import './App.css'
import ConfirmModal from './ConfirmModal'

const API_BASE = '/api'

// figlet "TaskManager"
const BANNER = [
  ' _____         _    __  __',
  '|_   _|_ _ ___| | _|  \\/  | __ _ _ __   __ _  __ _  ___ _ __',
  "  | |/ _` / __| |/ / |\\/| |/ _` | '_ \\ / _` |/ _` |/ _ \\ '__|",
  '  | | (_| \\__ \\   <| |  | | (_| | | | | (_| | (_| |  __/ |',
  '  |_|\\__,_|___/_|\\_\\_|  |_|\\__,_|_| |_|\\__,_|\\__, |\\___|_|',
  '                                             |___/',
].join('\n')

/** Text progress bar such as ████░░░░░░. */
function bar(value, max, width = 10) {
  const filled = max > 0 ? Math.round((value / max) * width) : 0
  return '█'.repeat(filled) + '░'.repeat(width - filled)
}

const time = (d) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
const date = (s) => new Date(s).toLocaleDateString()

/** A boxed pane with its title set into the top border, like PGaas. */
function Pane({ title, extra, className = '', children }) {
  return (
    <section className={`pane ${className}`}>
      <div className="pane-title">
        <span>{title}</span>
        {extra != null && <span className="pane-extra">{extra}</span>}
      </div>
      {children}
    </section>
  )
}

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
  const [updatedAt, setUpdatedAt] = useState(null)
  const [online, setOnline] = useState(null) // null = connecting, true / false after the first call
  const titleRef = useRef(null)
  const searchRef = useRef(null)

  const loadTodos = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`${API_BASE}/todos`)
      if (!res.ok) throw new Error('Failed to load todos')
      setTodos(await res.json())
      setUpdatedAt(new Date())
      setOnline(true)
      setError(null)
    } catch (e) {
      setOnline(false)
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

  useEffect(() => { loadTodos(); loadStats() }, [loadTodos, loadStats])

  const refresh = () => { setSearchTerm(''); loadTodos(); loadStats() }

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
    title: 'rm task?',
    message: <>“<strong>{todo.title}</strong>” will be permanently deleted.</>,
    confirmLabel: 'delete',
    onConfirm: async () => { await deleteTodo(todo.id); setConfirmDialog(null) },
  })

  const requestClearCompleted = () => setConfirmDialog({
    title: 'clear completed tasks?',
    message: `${stats.completed} completed task${stats.completed !== 1 ? 's' : ''} will be permanently deleted.`,
    confirmLabel: 'clear done',
    onConfirm: async () => { await deleteCompletedTodos(); setConfirmDialog(null) },
  })

  const handleSearch = (e) => { setSearchTerm(e.target.value); searchTodos(e.target.value) }

  // Keyboard: "/" focuses search, "n" focuses the new-task title. Ignored while typing or in a dialog.
  useEffect(() => {
    const onKey = (e) => {
      if (confirmDialog || e.ctrlKey || e.metaKey || e.altKey) return
      const tag = e.target.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus() }
      else if (e.key === 'n') { e.preventDefault(); titleRef.current?.focus() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirmDialog])

  const filters = [
    ['all', 'all', stats.total],
    ['pending', 'pending', stats.pending],
    ['completed', 'done', stats.completed],
  ]
  const pct = stats.total ? Math.round((stats.completed / stats.total) * 100) : 0

  return (
    <div className="window">

      {/* ── BREADCRUMB BAR ── */}
      <nav className="tabbar">
        <span className="crumbs" aria-label="Where you are">
          <span className="green">taskmanager</span>
          <span className="dim"> › </span>
          <span>tasks</span>
          <span className="dim"> › </span>
          <span className="cyan">{filters.find(f => f[0] === filter)[1]}</span>
          {searchTerm && <><span className="dim"> › </span><span className="yellow">/{searchTerm}</span></>}
        </span>
        <span className="keys dim"><kbd>n</kbd> new · <kbd>/</kbd> search · <kbd>esc</kbd> cancel</span>
      </nav>

      <main className="panel">
        <div className="tab-body">

          {/* ── HEAD: banner + refresh ── */}
          <div className="dash-head">
            <div className="banner">
              <pre className="green">{BANNER}</pre>
              <span className="dim">tasks, from the terminal</span>
            </div>
            <div className="toolbar">
              <span className="dim">updated {updatedAt ? time(updatedAt) : '—'}</span>
              <button onClick={refresh} disabled={loading}>↻ refresh</button>
            </div>
          </div>

          {/* ── ERROR ── */}
          {error && (
            <div className="error-line" role="alert">
              <span><span className="red bold">error:</span> {error}</span>
              <button className="act act-red" onClick={() => setError(null)}>dismiss</button>
            </div>
          )}

          <div className="dash-split">

            {/* ── LEFT: stats + new task ── */}
            <div className="side">
              <Pane title="stats" extra={`${pct}% done`}>
                <dl className="facts">
                  <div><dt>total</dt><dd className="cyan">{stats.total}</dd></div>
                  <div><dt>pending</dt><dd className="yellow">{stats.pending}</dd></div>
                  <div><dt>done</dt><dd className="green">{stats.completed}</dd></div>
                </dl>
                <div className="progress"><span className="green">{bar(stats.completed, stats.total, 20)}</span> <span className="dim">{stats.completed}/{stats.total}</span></div>
              </Pane>

              <Pane title="new task">
                <form className="term-form" onSubmit={e => { e.preventDefault(); createTodo() }}>
                  <label className="prompt" htmlFor="todo-title">
                    <span className="green">$</span> <span className="dim">title</span>
                  </label>
                  <input
                    id="todo-title"
                    ref={titleRef}
                    type="text"
                    className="term-input"
                    placeholder="what needs to be done?"
                    autoComplete="off"
                    value={newTodo.title}
                    onChange={e => setNewTodo(prev => ({ ...prev, title: e.target.value }))}
                  />
                  <label className="prompt" htmlFor="todo-desc">
                    <span className="green">$</span> <span className="dim">description (optional)</span>
                  </label>
                  <textarea
                    id="todo-desc"
                    className="term-input"
                    placeholder="add a description…"
                    value={newTodo.description}
                    onChange={e => setNewTodo(prev => ({ ...prev, description: e.target.value }))}
                  />
                  <div className="card-actions">
                    <button type="submit" className="act act-solid" disabled={loading || !newTodo.title.trim()}>
                      {loading ? 'adding…' : '+ add task'}
                    </button>
                  </div>
                </form>
              </Pane>
            </div>

            {/* ── RIGHT: search, filters, list ── */}
            <Pane title="tasks" extra={`${filteredTodos.length} item${filteredTodos.length !== 1 ? 's' : ''}`} className="tasks-pane">
              <div className="toolbar">
                <label className="search">
                  <span className="green">/</span>
                  <input
                    ref={searchRef}
                    type="text"
                    className="term-input"
                    placeholder="search tasks…"
                    aria-label="Search tasks by title"
                    value={searchTerm}
                    onChange={handleSearch}
                    onKeyDown={e => { if (e.key === 'Escape') { setSearchTerm(''); searchTodos(''); e.target.blur() } }}
                  />
                </label>
                <div className="seg-toggle" role="group" aria-label="Filter tasks">
                  {filters.map(([key, label, count]) => (
                    <button key={key} className={filter === key ? 'on' : ''} aria-pressed={filter === key} onClick={() => setFilter(key)}>
                      {label} <span className="count">{count}</span>
                    </button>
                  ))}
                </div>
                {stats.completed > 0 && (
                  <button className="act act-red right" onClick={requestClearCompleted}>clear done</button>
                )}
              </div>

              {loading && todos.length === 0 && (
                <div className="loading dim">loading tasks<span className="cursor" /></div>
              )}

              {filteredTodos.length === 0 && !loading && (
                <div className="empty dim">
                  <span className="green">✓</span>{' '}
                  {searchTerm                ? `no tasks match "${searchTerm}"` :
                   filter === 'all'          ? 'no tasks yet: add one on the left (n)' :
                   filter === 'pending'      ? 'no pending tasks' :
                                               'no completed tasks yet'}
                </div>
              )}

              <ul className="todo-list">
                {filteredTodos.map(todo => (
                  <li key={todo.id} className={`todo-row${todo.completed ? ' done' : ''}${editingTodo === todo.id ? ' editing' : ''}`}>

                    {editingTodo === todo.id ? (
                      /* ── EDIT MODE ── */
                      <div className="edit-form" onKeyDown={e => e.key === 'Escape' && cancelEditing()}>
                        <span className="dim">editing #{todo.id}</span>
                        <input
                          type="text"
                          className="term-input"
                          aria-label="Title"
                          value={editForm.title}
                          onChange={e => setEditForm(prev => ({ ...prev, title: e.target.value }))}
                          onKeyDown={e => e.key === 'Enter' && saveEdit()}
                          autoFocus
                        />
                        <textarea
                          className="term-input"
                          aria-label="Description"
                          value={editForm.description}
                          onChange={e => setEditForm(prev => ({ ...prev, description: e.target.value }))}
                          placeholder="description (optional)"
                        />
                        <div className="card-actions">
                          <button className="act" onClick={cancelEditing}>cancel</button>
                          <button className="act act-solid" onClick={saveEdit} disabled={!editForm.title.trim()}>save</button>
                        </div>
                      </div>
                    ) : (
                      /* ── VIEW MODE ── */
                      <>
                        <button
                          className="check"
                          role="checkbox"
                          aria-checked={todo.completed}
                          aria-label={`Mark "${todo.title}" as ${todo.completed ? 'pending' : 'done'}`}
                          onClick={() => toggleTodo(todo.id)}
                        >
                          {todo.completed ? '[x]' : '[ ]'}
                        </button>
                        <div className="todo-body">
                          <div className="todo-line">
                            <span className="todo-id dim">#{todo.id}</span>
                            <span className="todo-title">{todo.title}</span>
                          </div>
                          {todo.description && <div className="todo-desc">{todo.description}</div>}
                          <div className="todo-meta dim">
                            created {date(todo.createdAt)}
                            {todo.updatedAt && ` · updated ${date(todo.updatedAt)}`}
                          </div>
                        </div>
                        <div className="todo-actions">
                          <button className="act" onClick={() => startEditing(todo)} aria-label={`Edit "${todo.title}"`}>edit ▸</button>
                          <button className="act act-red" onClick={() => requestDeleteTodo(todo)} aria-label={`Delete "${todo.title}"`}>rm</button>
                        </div>
                      </>
                    )}

                  </li>
                ))}
              </ul>
            </Pane>
          </div>
        </div>
      </main>

      {/* ── STATUS BAR ── */}
      <footer className="statusbar">
        <span className="seg seg-name">TASKMANAGER</span>
        <span className="seg">total <b className="cyan">{stats.total}</b></span>
        <span className="seg">pending <b className="yellow">{stats.pending}</b></span>
        <span className="seg">done <b className="green">{stats.completed}</b> <span className="green">{bar(stats.completed, stats.total, 10)}</span></span>
        <span className="seg links">
          <a href="/swagger-ui.html" target="_blank" rel="noreferrer">api docs</a>
        </span>
        {online === false
          ? <span className="seg red right">● disconnected</span>
          : online
            ? <span className="seg green right">● connected</span>
            : <span className="seg dim right">connecting…</span>}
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
