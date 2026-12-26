export interface Subject {
  _id: string
  name: string
}

export interface Course {
  _id: string
  name: string
  subjects: Array<string | Subject>
  createdAt?: string
  updatedAt?: string
}

export interface Batch {
  _id: string
  name: string
  course: string | Course
  starttime: string
  endtime: string
  createdAt?: string
  updatedAt?: string
}

export interface Student {
  _id: string
  name: string
  course: string | Course
  batch: string | Batch
  createdAt?: string
  updatedAt?: string
}

export interface CourseInput {
  name: string
  subjects: string[]
}

export interface BatchInput {
  name: string
  course: string
  starttime: string
  endtime: string
}

export interface StudentInput {
  name: string
  course: string
  batch: string
}

type HttpOptions = {
  method?: string
  body?: string
  headers?: Record<string, string>
}

const env = (
  globalThis as { process?: { env?: Record<string, string | undefined> } }
).process?.env

const DEFAULT_PORT = env?.PORT ?? '3000'

const API_BASE_URL = (
  env?.API_BASE_URL ?? `http://localhost:${DEFAULT_PORT}/api`
).replace(/\/$/, '')

async function request<T>(
  endpoint: string,
  options: HttpOptions = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`)
  }

  return (await response.json()) as T
}

async function get<T>(endpoint: string): Promise<T> {
  return request<T>(endpoint)
}

async function remove(endpoint: string): Promise<void> {
  await request(endpoint, { method: 'DELETE' })
}

export const api = {
  baseUrl: API_BASE_URL,
  subjects: {
    list: () => get<Subject[]>('/subjects'),
    create: (payload: { name: string }) =>
      request<Subject>('/subjects', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    remove: (id: string) => remove(`/subjects/${id}`),
  },
  courses: {
    list: () => get<Course[]>('/courses'),
    create: (payload: CourseInput) =>
      request<Course>('/courses', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    remove: (id: string) => remove(`/courses/${id}`),
  },
  batches: {
    list: () => get<Batch[]>('/batches'),
    create: (payload: BatchInput) =>
      request<Batch>('/batches', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    remove: (id: string) => remove(`/batches/${id}`),
  },
  students: {
    list: () => get<Student[]>('/students'),
    create: (payload: StudentInput) =>
      request<Student>('/students', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    remove: (id: string) => remove(`/students/${id}`),
  },
}

export default api
