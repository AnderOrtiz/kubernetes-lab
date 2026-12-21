import type { Task, TaskCreate, TaskUpdate } from '../types'

const API_URL = '/api/tasks'

async function request<T>(
    url: string,
    options?: RequestInit
): Promise<T> {
    const response = await fetch(url, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options?.headers,
        },
    })

    if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status}`)
    }

    return response.json() as Promise<T>
}

export const taskService = {
    getAll: (): Promise<Task[]> => {
        return request<Task[]>(API_URL)
    },

    create: (data: TaskCreate): Promise<Task> => {
        return request<Task>(API_URL, {
            method: 'POST',
            body: JSON.stringify(data),
        })
    },

    update: (id: number, data: TaskUpdate): Promise<Task> => {
        return request<Task>(`${API_URL}/${id}`, {
            method: 'PATCH',
            body: JSON.stringify(data),
        })
    },

    delete: (id: number): Promise<{ message: string }> => {
        return request<{ message: string }>(`${API_URL}/${id}`, {
            method: 'DELETE',
        })
    },
}