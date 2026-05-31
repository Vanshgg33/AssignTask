import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { TaskForm } from '@/components/tasks/task-form'
import { createTask } from '@/lib/actions/tasks'
import type { Employee, Holiday } from '@/lib/types'

export default async function NewTaskPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['super_admin', 'manager'].includes(profile.role)) redirect('/tasks')

  const [empResult, holidayResult] = await Promise.all([
    supabase.from('employees').select('*, profile:profiles(full_name)').eq('status', 'active').order('created_at'),
    supabase.from('holidays').select('*').order('holiday_date'),
  ])

  return (
    <div>
      <Header title="Create Task" description="Assign a new task to a team member" />
      <div className="p-6 max-w-3xl">
        <TaskForm
          action={createTask}
          employees={(empResult.data ?? []) as (Employee & { profile: { full_name: string } })[]}
          holidays={(holidayResult.data ?? []) as Holiday[]}
          mode="create"
        />
      </div>
    </div>
  )
}
