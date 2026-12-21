import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  Circle,
  ListTodo,
  Plus,
  Trash2,
  LoaderCircle,
} from 'lucide-react'

import { taskService } from './services/taskService'
import type { Task } from './types'

import './App.css'

function App() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function loadTasks() {
    try {
      setError(null)
      const data = await taskService.getAll()
      setTasks(data)
    } catch {
      setError('No se pudieron cargar las tareas.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadTasks()
  }, [])

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (!title.trim()) return

    try {
      setSubmitting(true)
      setError(null)

      const newTask = await taskService.create({
        title: title.trim(),
      })

      setTasks((current) => [...current, newTask])
      setTitle('')
    } catch {
      setError('No se pudo crear la tarea.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleToggle(task: Task) {
    try {
      setError(null)

      const updated = await taskService.update(task.id, {
        completed: !task.completed,
      })

      setTasks((current) =>
        current.map((item) =>
          item.id === updated.id ? updated : item
        )
      )
    } catch {
      setError('No se pudo actualizar la tarea.')
    }
  }

  async function handleDelete(id: number) {
    try {
      setError(null)

      await taskService.delete(id)

      setTasks((current) =>
        current.filter((task) => task.id !== id)
      )
    } catch {
      setError('No se pudo eliminar la tarea.')
    }
  }

  const completed = tasks.filter((task) => task.completed).length
  const pending = tasks.length - completed

  return (
    <main className="app-container">
      <header className="header">
        <div className="brand">
          <div className="brand-icon">
            <ListTodo size={26} />
          </div>

          <div>
            <h1>Task Manager</h1>
            <p>Organiza tus tareas y alcanza tus objetivos.</p>
          </div>
        </div>

        <span className="status">
          <span className="status-dot" />
          API conectada
        </span>
      </header>

      <section className="stats">
        <div className="stat-card">
          <span>Total de tareas</span>
          <strong>{tasks.length}</strong>
        </div>

        <div className="stat-card">
          <span>Pendientes</span>
          <strong>{pending}</strong>
        </div>

        <div className="stat-card">
          <span>Completadas</span>
          <strong>{completed}</strong>
        </div>
      </section>

      <section className="task-section">
        <div className="section-heading">
          <div>
            <h2>Mis tareas</h2>
            <p>Administra tus actividades.</p>
          </div>
        </div>

        <form className="task-form" onSubmit={handleCreate}>
          <input
            type="text"
            placeholder="¿Qué necesitas hacer?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={150}
          />

          <button type="submit" disabled={submitting || !title.trim()}>
            {submitting ? (
              <LoaderCircle className="spin" size={18} />
            ) : (
              <Plus size={18} />
            )}
            Agregar
          </button>
        </form>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        {loading ? (
          <div className="empty-state">
            <LoaderCircle className="spin" size={28} />
            <p>Cargando tareas...</p>
          </div>
        ) : tasks.length === 0 ? (
          <div className="empty-state">
            <ListTodo size={38} />
            <h3>No tienes tareas todavía</h3>
            <p>Agrega tu primera tarea para comenzar.</p>
          </div>
        ) : (
          <div className="task-list">
            {tasks.map((task) => (
              <article
                key={task.id}
                className={`task-item ${task.completed ? 'completed' : ''}`}
              >
                <button
                  className="toggle-button"
                  onClick={() => handleToggle(task)}
                  aria-label="Cambiar estado de tarea"
                >
                  {task.completed ? (
                    <CheckCircle2 size={23} />
                  ) : (
                    <Circle size={23} />
                  )}
                </button>

                <span className="task-title">
                  {task.title}
                </span>

                <button
                  className="delete-button"
                  onClick={() => handleDelete(task.id)}
                  aria-label="Eliminar tarea"
                >
                  <Trash2 size={19} />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer>
        <span>Task Manager</span>
        <span>React + FastAPI + PostgreSQL</span>
      </footer>
    </main>
  )
}

export default App