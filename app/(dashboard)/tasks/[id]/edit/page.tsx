import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { TaskForm } from '@/components/tasks/task-form'
import { updateTask } from '@/lib/actions/tasks'
import type { Task, Employee, Holiday } from '@/lib/types'

interface Props { params: Promise<{ id: string }> }

export default async function EditTaskPage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['super_admin', 'manager'].includes(profile.role)) redirect('/tasks')

  const [taskResult, empResult, holidayResult] = await Promise.all([
    supabase.from('tasks').select('*').eq('id', id).single(),
    supabase.from('employees').select('*, profile:profiles(full_name)').eq('status', 'active'),
    supabase.from('holidays').select('*'),
  ])

  if (!taskResult.data) notFound()

  return (
    <div>
      <Header title="Edit Task" />
      <div className="p-6 max-w-3xl">
        <TaskForm
          action={updateTask}
          task={taskResult.data as Task}
          employees={(empResult.data ?? []) as (Employee & { profile: { full_name: string } })[]}
          holidays={(holidayResult.data ?? []) as Holiday[]}
          mode="edit"
        />
      </div>
    </div>
  )
}
