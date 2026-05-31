import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { ReportsClient } from '@/components/reports/reports-client'

export const dynamic = 'force-dynamic'

export default async function ReportsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['super_admin', 'manager'].includes(profile.role)) redirect('/dashboard')

  const [tasksResult, employeesResult, scoresResult, settingsResult] = await Promise.all([
    supabase.from('tasks').select(`
      id, title, priority, status, weight, due_date, completed_at, created_at,
      employee:employees(
        employee_code,
        profile:profiles(full_name),
        department:departments(name)
      )
    `).order('created_at', { ascending: false }),
    supabase.from('employees').select(`
      id, employee_code, designation, status,
      profile:profiles(full_name, email),
      department:departments(name)
    `).eq('status', 'active'),
    supabase.from('performance_scores').select('employee_id, score, is_on_time, period_month, period_year, completed_at'),
    supabase.from('settings').select('key, value').in('key', ['score_on_time', 'score_late', 'company_name']),
  ])

  const companyName = settingsResult.data?.find((s) => s.key === 'company_name')?.value ?? 'My Company'

  return (
    <div>
      <Header title="Reports" description="Generate and export performance reports" />
      <div className="p-6">
        <ReportsClient
          tasks={tasksResult.data ?? []}
          employees={employeesResult.data ?? []}
          scores={scoresResult.data ?? []}
          companyName={String(companyName).replace(/"/g, '')}
        />
      </div>
    </div>
  )
}
