export type UserRole = 'super_admin' | 'manager' | 'employee'

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'
export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'overdue'
export type EmployeeStatus = 'active' | 'inactive'
export type NotificationType = 'task_assigned' | 'due_tomorrow' | 'overdue' | 'general'

export interface Profile {
  id: string
  email: string
  full_name: string
  role: UserRole
  avatar_url: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Department {
  id: string
  name: string
  description: string | null
  created_at: string
}

export interface Employee {
  id: string
  profile_id: string
  employee_code: string
  department_id: string | null
  designation: string
  phone: string | null
  date_joined: string
  status: EmployeeStatus
  created_at: string
  updated_at: string
  profile?: Profile
  department?: Department
}

export interface Task {
  id: string
  title: string
  description: string | null
  priority: TaskPriority
  weight: number
  due_date: string | null
  status: TaskStatus
  assigned_to: string | null
  assigned_by: string | null
  notes: string | null
  completed_at: string | null
  created_at: string
  updated_at: string
  employee?: Employee
  assigner?: Profile
}

export interface Holiday {
  id: string
  name: string
  holiday_date: string
  description: string | null
  created_at: string
}

export interface PerformanceScore {
  id: string
  employee_id: string
  task_id: string
  score: number
  is_on_time: boolean
  completed_at: string
  period_month: number
  period_year: number
  created_at: string
  task?: Task
  employee?: Employee
}

export interface Notification {
  id: string
  user_id: string
  title: string
  message: string
  type: NotificationType
  is_read: boolean
  task_id: string | null
  created_at: string
  task?: Task
}

export interface AppSettings {
  score_on_time: number
  score_late: number
  app_name: string
  company_name: string
}

export interface LeaderboardEntry {
  employee_id: string
  employee_code: string
  full_name: string
  department: string | null
  designation: string
  total_assigned: number
  total_completed: number
  completed_on_time: number
  completed_late: number
  total_score: number
}

export type LeaderboardPeriod = 'monthly' | 'quarterly' | 'yearly' | 'all_time'

export interface PaginationParams {
  page: number
  limit: number
}

export interface ActionResult<T = void> {
  success: boolean
  data?: T
  error?: string
}
