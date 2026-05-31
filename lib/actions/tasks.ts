'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'
import { calculateScore } from '@/lib/utils'

const taskSchema = z.object({
  title:        z.string().min(1, { message: 'Title is required' }),
  description:  z.string().optional(),
  priority:     z.enum(['low', 'medium', 'high', 'urgent']),
  weight:       z.coerce.number().min(0.1, { message: 'Weight must be greater than 0' }),
  due_date:     z.string().optional(),
  assigned_to:  z.string().optional(),
  notes:        z.string().optional(),
})

export async function createTask(_prevState: unknown, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['super_admin', 'manager'].includes(profile.role)) {
    return { error: 'Only managers can create tasks' }
  }

  const raw = {
    title:       formData.get('title'),
    description: formData.get('description') || undefined,
    priority:    formData.get('priority') || 'medium',
    weight:      formData.get('weight') || '1',
    due_date:    formData.get('due_date') || undefined,
    assigned_to: formData.get('assigned_to') || undefined,
    notes:       formData.get('notes') || undefined,
  }

  const parsed = taskSchema.safeParse(raw)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Validation error' }

  const { data: task, error } = await supabase.from('tasks').insert({
    title:       parsed.data.title,
    description: parsed.data.description ?? null,
    priority:    parsed.data.priority,
    weight:      parsed.data.weight,
    due_date:    parsed.data.due_date ? new Date(parsed.data.due_date).toISOString() : null,
    assigned_to: parsed.data.assigned_to ?? null,
    assigned_by: user.id,
    notes:       parsed.data.notes ?? null,
    status:      'pending',
  }).select().single()

  if (error) return { error: error.message }

  // Create notification for assigned employee
  if (task && parsed.data.assigned_to) {
    const { data: assignedEmp } = await supabase
      .from('employees')
      .select('profile_id')
      .eq('id', parsed.data.assigned_to)
      .single()

    if (assignedEmp) {
      await supabase.from('notifications').insert({
        user_id: assignedEmp.profile_id,
        title:   'New Task Assigned',
        message: `You have been assigned: "${task.title}"`,
        type:    'task_assigned',
        task_id: task.id,
      })
    }
  }

  revalidatePath('/tasks')
  revalidatePath('/dashboard')
  return { success: true, taskId: task.id }
}

export async function updateTask(_prevState: unknown, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const taskId = formData.get('task_id') as string

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['super_admin', 'manager'].includes(profile.role)) {
    return { error: 'Only managers can edit tasks' }
  }

  const raw = {
    title:       formData.get('title'),
    description: formData.get('description') || undefined,
    priority:    formData.get('priority') || 'medium',
    weight:      formData.get('weight') || '1',
    due_date:    formData.get('due_date') || undefined,
    assigned_to: formData.get('assigned_to') || undefined,
    notes:       formData.get('notes') || undefined,
  }

  const parsed = taskSchema.safeParse(raw)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Validation error' }

  const { error } = await supabase.from('tasks').update({
    title:       parsed.data.title,
    description: parsed.data.description ?? null,
    priority:    parsed.data.priority,
    weight:      parsed.data.weight,
    due_date:    parsed.data.due_date ? new Date(parsed.data.due_date).toISOString() : null,
    assigned_to: parsed.data.assigned_to ?? null,
    notes:       parsed.data.notes ?? null,
  }).eq('id', taskId)

  if (error) return { error: error.message }

  revalidatePath('/tasks')
  revalidatePath(`/tasks/${taskId}`)
  return { success: true }
}

export async function updateTaskStatus(taskId: string, status: 'pending' | 'in_progress' | 'completed' | 'overdue') {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data: task } = await supabase.from('tasks').select('*').eq('id', taskId).single()
  if (!task) return { error: 'Task not found' }

  const now  = new Date()
  const updates: Record<string, unknown> = { status }

  if (status === 'completed') {
    updates.completed_at = now.toISOString()

    // Calculate performance score
    const isOnTime = task.due_date ? now <= new Date(task.due_date) : true

    // Get scoring settings
    const { data: settings } = await supabase
      .from('settings')
      .select('key, value')
      .in('key', ['score_on_time', 'score_late'])

    const scoreMap = Object.fromEntries((settings ?? []).map((s) => [s.key, Number(s.value)]))
    const onTimeScore = scoreMap['score_on_time'] ?? 100
    const lateScore   = scoreMap['score_late']    ?? 0

    const score = calculateScore(isOnTime, task.weight, onTimeScore, lateScore)

    if (task.assigned_to) {
      await supabase.from('performance_scores').upsert({
        employee_id:  task.assigned_to,
        task_id:      taskId,
        score,
        is_on_time:   isOnTime,
        completed_at: now.toISOString(),
        period_month: now.getMonth() + 1,
        period_year:  now.getFullYear(),
      }, { onConflict: 'task_id' })
    }
  }

  const { error } = await supabase.from('tasks').update(updates).eq('id', taskId)
  if (error) return { error: error.message }

  revalidatePath('/tasks')
  revalidatePath(`/tasks/${taskId}`)
  revalidatePath('/dashboard')
  revalidatePath('/leaderboard')
  return { success: true }
}

export async function deleteTask(taskId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['super_admin', 'manager'].includes(profile.role)) {
    return { error: 'Insufficient permissions' }
  }

  const { error } = await supabase.from('tasks').delete().eq('id', taskId)
  if (error) return { error: error.message }

  revalidatePath('/tasks')
  revalidatePath('/dashboard')
  return { success: true }
}

export async function syncOverdueTasks() {
  const supabase = await createClient()
  const now = new Date().toISOString()

  await supabase
    .from('tasks')
    .update({ status: 'overdue' })
    .lt('due_date', now)
    .in('status', ['pending', 'in_progress'])

  revalidatePath('/tasks')
  revalidatePath('/dashboard')
  return { success: true }
}
