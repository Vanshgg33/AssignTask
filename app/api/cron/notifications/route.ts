import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const now      = new Date()
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)

  const tomorrowStart = new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate())
  const tomorrowEnd   = new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate() + 1)

  // Mark overdue tasks
  await supabase
    .from('tasks')
    .update({ status: 'overdue' })
    .lt('due_date', now.toISOString())
    .in('status', ['pending', 'in_progress'])

  // Due tomorrow notifications
  const { data: dueTasks } = await supabase
    .from('tasks')
    .select('id, title, assigned_to, employees!inner(profile_id)')
    .gte('due_date', tomorrowStart.toISOString())
    .lt('due_date', tomorrowEnd.toISOString())
    .in('status', ['pending', 'in_progress'])
    .not('assigned_to', 'is', null)

  let dueTomorrowCount = 0
  for (const task of dueTasks ?? []) {
    const profileId = (task.employees as unknown as { profile_id: string })?.profile_id
    if (!profileId) continue

    // Avoid duplicate notifications
    const { data: existing } = await supabase
      .from('notifications')
      .select('id')
      .eq('task_id', task.id)
      .eq('type', 'due_tomorrow')
      .gte('created_at', tomorrowStart.toISOString())

    if (!existing || existing.length === 0) {
      await supabase.from('notifications').insert({
        user_id: profileId,
        title:   'Task Due Tomorrow',
        message: `"${task.title}" is due tomorrow. Make sure to complete it on time.`,
        type:    'due_tomorrow',
        task_id: task.id,
      })
      dueTomorrowCount++
    }
  }

  // Overdue task notifications
  const { data: overdueTasks } = await supabase
    .from('tasks')
    .select('id, title, assigned_to, employees!inner(profile_id)')
    .eq('status', 'overdue')
    .not('assigned_to', 'is', null)

  let overdueCount = 0
  for (const task of overdueTasks ?? []) {
    const profileId = (task.employees as unknown as { profile_id: string })?.profile_id
    if (!profileId) continue

    // Only notify once per day
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const { data: existing } = await supabase
      .from('notifications')
      .select('id')
      .eq('task_id', task.id)
      .eq('type', 'overdue')
      .gte('created_at', today.toISOString())

    if (!existing || existing.length === 0) {
      await supabase.from('notifications').insert({
        user_id: profileId,
        title:   'Task Overdue',
        message: `"${task.title}" is overdue. Please complete it as soon as possible.`,
        type:    'overdue',
        task_id: task.id,
      })
      overdueCount++
    }
  }

  return NextResponse.json({
    success: true,
    stats: {
      due_tomorrow_notifications: dueTomorrowCount,
      overdue_notifications:      overdueCount,
    },
  })
}
