import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { format, isAfter, isBefore, parseISO, startOfDay } from 'date-fns'
import type { TaskPriority, TaskStatus } from './types'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string | Date | null): string {
  if (!date) return '—'
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    return format(d, 'MMM d, yyyy')
  } catch {
    return '—'
  }
}

export function formatDateTime(date: string | Date | null): string {
  if (!date) return '—'
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    return format(d, 'MMM d, yyyy h:mm a')
  } catch {
    return '—'
  }
}

export function isOverdue(dueDate: string | null, status: TaskStatus): boolean {
  if (!dueDate || status === 'completed') return false
  return isAfter(new Date(), parseISO(dueDate))
}

export function isDueTomorrow(dueDate: string | null): boolean {
  if (!dueDate) return false
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  const due = parseISO(dueDate)
  return (
    due.getFullYear() === tomorrow.getFullYear() &&
    due.getMonth() === tomorrow.getMonth() &&
    due.getDate() === tomorrow.getDate()
  )
}

export function isHoliday(date: string, holidays: Array<{ holiday_date: string }>): boolean {
  return holidays.some((h) => h.holiday_date === date.split('T')[0])
}

export function getPriorityColor(priority: TaskPriority): string {
  const map: Record<TaskPriority, string> = {
    low:    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    medium: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    high:   'bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300',
    urgent: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  }
  return map[priority]
}

export function getStatusColor(status: TaskStatus): string {
  const map: Record<TaskStatus, string> = {
    pending:     'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    in_progress: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
    completed:   'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
    overdue:     'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
  }
  return map[status]
}

export function formatPriority(priority: TaskPriority): string {
  return priority.charAt(0).toUpperCase() + priority.slice(1)
}

export function formatStatus(status: TaskStatus): string {
  return status.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export function calculateScore(
  isOnTime: boolean,
  weight: number,
  onTimeMultiplier: number,
  lateMultiplier: number
): number {
  const multiplier = isOnTime ? onTimeMultiplier : lateMultiplier
  return multiplier * weight
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)
}

export function generateEmployeeCode(existingCodes: string[]): string {
  const max = existingCodes
    .map((c) => parseInt(c.replace(/\D/g, ''), 10))
    .filter((n) => !isNaN(n))
    .reduce((a, b) => Math.max(a, b), 0)
  return `EMP${String(max + 1).padStart(3, '0')}`
}

export function getPeriodDates(
  period: 'monthly' | 'quarterly' | 'yearly' | 'all_time',
  year?: number,
  month?: number,
  quarter?: number
): { start: Date | null; end: Date | null } {
  const now = new Date()
  const y = year ?? now.getFullYear()

  if (period === 'all_time') return { start: null, end: null }

  if (period === 'monthly') {
    const m = month ?? now.getMonth()
    const start = new Date(y, m, 1)
    const end   = new Date(y, m + 1, 0, 23, 59, 59)
    return { start, end }
  }

  if (period === 'quarterly') {
    const q = quarter ?? Math.floor(now.getMonth() / 3)
    const start = new Date(y, q * 3, 1)
    const end   = new Date(y, q * 3 + 3, 0, 23, 59, 59)
    return { start, end }
  }

  // yearly
  return {
    start: new Date(y, 0, 1),
    end:   new Date(y, 11, 31, 23, 59, 59),
  }
}
