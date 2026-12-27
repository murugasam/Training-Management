export type UserRole =
  | 'super_admin'
  | 'institute_admin'
  | 'staff'
  | 'trainer'
  | 'student'

export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
  organizationId: string
  organizationName: string
}

export interface OrganizationUser {
  _id: string
  id?: string
  name: string
  email: string
  role: UserRole
  status: 'active' | 'inactive'
  organizationId?: string
  organizationName?: string
  createdAt?: string
  updatedAt?: string
}

export interface Subject {
  _id: string
  name: string
  code?: string
  description?: string
}

export interface Trainer {
  _id: string
  name: string
  email?: string
  phone?: string
  skills?: string[]
  availability?: string
  status?: 'Active' | 'On Leave' | 'Inactive'
  assignedBatches?: Array<{ _id: string; name: string; status?: string }>
  assignedCourses?: Array<{ _id: string; name: string }>
}

export interface Course {
  _id: string
  name: string
  code?: string
  description?: string
  duration?: string
  fees?: number
  status?: 'Active' | 'Draft' | 'Archived'
  trainer?: string | Trainer | null
  subjects: Array<string | Subject>
  createdAt?: string
  updatedAt?: string
}

export interface Batch {
  _id: string
  batchCode?: string
  name: string
  course: string | Course | null
  trainer?: string | Trainer | null
  starttime: string
  endtime: string
  weeklySchedule?: string[]
  maxCapacity?: number
  status?: 'Upcoming' | 'Active' | 'Completed' | 'Cancelled'
  createdAt?: string
  updatedAt?: string
}

export interface Student {
  _id: string
  studentId?: string
  name: string
  email?: string
  phone?: string
  course: string | Course | null
  batch: string | Batch | null
  status?: 'Active' | 'Inactive' | 'Completed' | 'Dropped'
  notes?: string
  createdAt?: string
  updatedAt?: string
}

export interface AttendanceRecord {
  _id: string
  batch: { _id: string; name: string } | string
  student: { _id: string; name: string; studentId?: string } | string
  dateKey: string
  status: 'Present' | 'Absent' | 'Late' | 'Leave'
  remarks?: string
}

export interface PaymentRecord {
  _id: string
  student: { _id: string; name: string; studentId?: string; email?: string } | string
  course: { _id: string; name: string; fees?: number } | string
  totalFee: number
  discount: number
  amountPaid: number
  paymentMethod: string
  receiptNo: string
  status: 'Paid' | 'Partial' | 'Pending' | 'Overdue'
  paidAt?: string
  notes?: string
}

export interface Enquiry {
  _id: string
  name: string
  email?: string
  phone: string
  interestedCourse?: { _id: string; name: string } | string | null
  source: string
  followUpDate?: string
  status: 'New' | 'Contacted' | 'Interested' | 'Converted' | 'Lost'
  notes?: string
}

export interface ScheduleItem {
  _id: string
  title: string
  course: { _id: string; name: string } | string
  batch: { _id: string; name: string } | string
  trainer?: { _id: string; name: string } | string | null
  dateKey: string
  startTime: string
  endTime: string
  room?: string
  status: 'Upcoming' | 'Completed' | 'Cancelled'
}

export interface Exam {
  _id: string
  title: string
  course: { _id: string; name: string } | string
  batch: { _id: string; name: string } | string
  examDate: string
  maxMarks: number
  results: Array<{
    student: { _id: string; name: string; studentId?: string } | string
    marks: number
    grade: string
    remarks?: string
  }>
}

export interface Certificate {
  _id: string
  certificateNo: string
  student: { _id: string; name: string; studentId?: string } | string
  course: { _id: string; name: string } | string
  completionDate: string
}

export interface NotificationItem {
  _id: string
  title: string
  message: string
  category: string
  read: boolean
  createdAt: string
}

export interface DashboardSummary {
  metrics: {
    totalStudents: number
    activeStudents: number
    totalCourses: number
    activeBatches: number
    totalTrainers: number
    todayAttendance: {
      marked: number
      present: number
      percentage: number
    }
    pendingFees: number
    monthlyRevenue: number
  }
  recentStudents: Student[]
  upcomingBatches: Batch[]
  revenueChart: Array<{ month: string; amount: number }>
  attendanceBreakdown: Record<string, number>
}

export type CourseInput = {
  name: string
  subjects: string[]
  code?: string
  description?: string
  duration?: string
  fees?: number
}

export type BatchInput = {
  name: string
  course: string
  starttime: string
  endtime: string
  trainer?: string
  maxCapacity?: number
}

export type StudentInput = {
  name: string
  course: string
  batch: string
  email?: string
  phone?: string
  status?: string
  notes?: string
}

export type TabKey =
  | 'dashboard'
  | 'students'
  | 'courses'
  | 'batches'
  | 'subjects'
  | 'trainers'
  | 'attendance'
  | 'payments'
  | 'enquiries'
  | 'schedules'
  | 'exams'
  | 'certificates'
  | 'reports'
  | 'settings'

export type DeleteTarget =
  | { type: 'subject'; id: string; label: string }
  | { type: 'course'; id: string; label: string }
  | { type: 'batch'; id: string; label: string }
  | { type: 'student'; id: string; label: string }
  | { type: 'trainer'; id: string; label: string }

export type Toast = { id: number; message: string; kind: 'success' | 'error' }
