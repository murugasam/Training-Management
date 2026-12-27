import type {
  AuthUser,
  OrganizationUser,
  Subject,
  Course,
  Batch,
  Student,
  Trainer,
  AttendanceRecord,
  PaymentRecord,
  Enquiry,
  ScheduleItem,
  Exam,
  Certificate,
  NotificationItem,
  DashboardSummary,
  CourseInput,
  BatchInput,
  StudentInput,
} from '../types'

function resolveApiBaseUrl(): string {
  const raw = (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_API_URL || '/api'
  )
    .trim()
    .replace(/\/+$/, '')

  if (!raw || raw === '/api') return '/api'
  return raw.endsWith('/api') ? raw : `${raw}/api`
}

const API_BASE_URL = resolveApiBaseUrl()

const TOKEN_KEY = 'tms_auth_token'
const CACHE_PREFIX = 'tms_tenant_cache_'
const QUEUE_KEY = 'tms_tenant_queue_'

function getToken(): string {
  try {
    return sessionStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) sessionStorage.setItem(TOKEN_KEY, token)
    else sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    // Ignore storage errors
  }
}

export function clearClientCaches(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY)
    const keysToRemove: string[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k && (k.startsWith(CACHE_PREFIX) || k.startsWith(QUEUE_KEY))) {
        keysToRemove.push(k)
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k))
    window.dispatchEvent(new Event('tms-queue-updated'))
  } catch {
    // Ignore storage errors
  }
}

async function fetchApi(endpoint: string, options: RequestInit = {}): Promise<Response> {
  const url = `${API_BASE_URL}${endpoint}`
  const token = getToken()

  let response: Response
  try {
    response = await fetch(url, {
      credentials: 'include',
      ...options,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
  } catch {
    throw new Error(
      'Cannot reach the backend server. Verify the API configuration and backend availability.'
    )
  }

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}))
    const fallback =
      response.status === 502 || response.status === 503 || response.status === 504
        ? 'Cannot reach the backend server. Verify the API configuration and backend availability.'
        : `Request failed (${response.status})`
    const message =
      (errBody as { message?: string; error?: string }).message ||
      (errBody as { error?: string }).error ||
      fallback
    throw new Error(message)
  }

  return response
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const response = await fetchApi(endpoint, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  })

  if (response.status === 204) return undefined as T

  const contentType = response.headers.get('content-type') || ''
  if (contentType.includes('text/html')) {
    throw new Error(
      'Received HTML instead of JSON from the API. Verify VITE_API_URL points to your backend /api.'
    )
  }

  return (await response.json()) as T
}

export const api = {
  getPendingCount: () => 0,
  syncPending: async () => 0,

  auth: {
    signup: (payload: {
      name: string
      email: string
      password: string
      organizationName?: string
    }) =>
      request<{ token: string; user: AuthUser }>('/auth/signup', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    login: (payload: { email: string; password: string }) =>
      request<{ token: string; user: AuthUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    logout: () => request<{ message: string }>('/auth/logout', { method: 'POST' }),
    me: () => request<{ user: AuthUser }>('/auth/me'),
    users: (params?: { search?: string; role?: string; status?: string }) => {
      const q = new URLSearchParams()
      if (params?.search) q.set('search', params.search)
      if (params?.role) q.set('role', params.role)
      if (params?.status) q.set('status', params.status)
      const qs = q.toString()
      return request<OrganizationUser[]>(`/auth/users${qs ? `?${qs}` : ''}`)
    },
    createUser: (payload: { name: string; email: string; password: string; role: string }) =>
      request<OrganizationUser>('/auth/users', { method: 'POST', body: JSON.stringify(payload) }),
    updateUser: (
      id: string,
      payload: { name?: string; email?: string; role?: string; status?: string; password?: string }
    ) =>
      request<OrganizationUser>(`/auth/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
    updateUserStatus: (id: string, status: 'active' | 'inactive') =>
      request<OrganizationUser>(`/auth/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    deleteUser: (id: string) =>
      request<{ message: string }>(`/auth/users/${id}`, { method: 'DELETE' }),
  },

  dashboard: {
    summary: () => request<DashboardSummary>('/dashboard/summary'),
  },

  subjects: {
    list: () => request<Subject[]>('/subjects'),
    create: (payload: { name: string; code?: string; description?: string }) =>
      request<Subject>('/subjects', { method: 'POST', body: JSON.stringify(payload) }),
    remove: (id: string) => request<void>(`/subjects/${id}`, { method: 'DELETE' }),
  },

  courses: {
    list: () => request<Course[]>('/courses'),
    create: (payload: CourseInput) =>
      request<Course>('/courses', { method: 'POST', body: JSON.stringify(payload) }),
    remove: (id: string) => request<void>(`/courses/${id}`, { method: 'DELETE' }),
  },

  batches: {
    list: () => request<Batch[]>('/batches'),
    create: (payload: BatchInput) =>
      request<Batch>('/batches', { method: 'POST', body: JSON.stringify(payload) }),
    remove: (id: string) => request<void>(`/batches/${id}`, { method: 'DELETE' }),
  },

  students: {
    list: (query = '') => request<Student[]>(`/students${query}`),
    detail: (id: string) =>
      request<{ student: Student; attendance: AttendanceRecord[]; payments: PaymentRecord[] }>(
        `/students/${id}`
      ),
    create: (payload: StudentInput) =>
      request<Student>('/students', { method: 'POST', body: JSON.stringify(payload) }),
    update: (id: string, payload: Partial<StudentInput>) =>
      request<Student>(`/students/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
    remove: (id: string) => request<void>(`/students/${id}`, { method: 'DELETE' }),
    exportCsvUrl: () => `${API_BASE_URL}/students/export/csv`,
    exportCsv: async (): Promise<void> => {
      const response = await fetchApi('/students/export/csv')
      const blob = await response.blob()
      const blobUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = blobUrl
      link.download = 'students.csv'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(blobUrl)
    },
  },

  trainers: {
    list: () => request<Trainer[]>('/trainers'),
    create: (payload: { name: string; email?: string; phone?: string; skills?: string; availability?: string }) =>
      request<Trainer>('/trainers', { method: 'POST', body: JSON.stringify(payload) }),
    remove: (id: string) => request<void>(`/trainers/${id}`, { method: 'DELETE' }),
  },

  attendance: {
    list: (query = '') => request<AttendanceRecord[]>(`/attendance${query}`),
    mark: (payload: { batch: string; student: string; dateKey: string; status: string; remarks?: string }) =>
      request<AttendanceRecord>('/attendance', { method: 'POST', body: JSON.stringify(payload) }),
  },

  payments: {
    list: () => request<PaymentRecord[]>('/payments'),
    create: (payload: {
      student: string
      course: string
      totalFee: number
      discount?: number
      amountPaid: number
      paymentMethod: string
      notes?: string
    }) => request<PaymentRecord>('/payments', { method: 'POST', body: JSON.stringify(payload) }),
  },

  enquiries: {
    list: () => request<Enquiry[]>('/enquiries'),
    create: (payload: { name: string; email?: string; phone: string; interestedCourse?: string; source?: string; notes?: string }) =>
      request<Enquiry>('/enquiries', { method: 'POST', body: JSON.stringify(payload) }),
    updateStatus: (id: string, status: string) =>
      request<Enquiry>(`/enquiries/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }),
    convert: (id: string, payload: { course: string; batch: string }) =>
      request(`/enquiries/${id}/convert`, { method: 'POST', body: JSON.stringify(payload) }),
  },

  schedules: {
    list: () => request<ScheduleItem[]>('/schedules'),
    create: (payload: {
      title: string
      course: string
      batch: string
      trainer?: string
      dateKey: string
      startTime: string
      endTime: string
      room?: string
    }) => request<ScheduleItem>('/schedules', { method: 'POST', body: JSON.stringify(payload) }),
    updateStatus: (id: string, status: string) =>
      request<ScheduleItem>(`/schedules/${id}`, { method: 'PUT', body: JSON.stringify({ status }) }),
  },

  exams: {
    list: () => request<Exam[]>('/exams'),
    create: (payload: { title: string; course: string; batch: string; examDate: string; maxMarks: number }) =>
      request<Exam>('/exams', { method: 'POST', body: JSON.stringify(payload) }),
    recordResult: (id: string, payload: { student: string; marks: number; remarks?: string }) =>
      request<Exam>(`/exams/${id}/results`, { method: 'POST', body: JSON.stringify(payload) }),
  },

  certificates: {
    list: () => request<Certificate[]>('/certificates'),
    issue: (payload: { student: string; course: string; completionDate?: string }) =>
      request<Certificate>('/certificates', { method: 'POST', body: JSON.stringify(payload) }),
    verify: (certificateNo: string) =>
      request<{ valid: boolean; studentName?: string; courseName?: string; instituteName?: string; completionDate?: string }>(
        `/certificates/verify/${encodeURIComponent(certificateNo)}`
      ),
  },

  notifications: {
    list: () => request<NotificationItem[]>('/notifications'),
    markRead: (id: string) => request(`/notifications/${id}/read`, { method: 'PUT' }),
    create: (payload: { title: string; message: string; category?: string }) =>
      request<NotificationItem>('/notifications', { method: 'POST', body: JSON.stringify(payload) }),
  },

  reports: {
    overview: (from?: string, to?: string) => {
      const params = new URLSearchParams()
      if (from) params.set('from', from)
      if (to) params.set('to', to)
      const q = params.toString()
      return request<{
        studentRegistrations: number
        enrollmentsByCourse: Array<{ course: string; students: number }>
        attendanceRate: number
        totalAttendanceRecords: number
        totalCollected: number
        totalOutstanding: number
        activeTrainers: number
      }>(`/reports/overview${q ? `?${q}` : ''}`)
    },
  },
}
