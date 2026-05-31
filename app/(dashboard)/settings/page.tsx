import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { SettingsClient } from '@/components/settings/settings-client'
import { DepartmentsClient } from '@/components/settings/departments-client'
import type { AppSettings, Department } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || profile.role !== 'super_admin') redirect('/dashboard')

  const [settingsResult, deptsResult, empCountResult] = await Promise.all([
    supabase.from('settings').select('key, value'),
    supabase.from('departments').select('*').order('name'),
    supabase.from('employees').select('department_id').not('department_id', 'is', null),
  ])

  // Build settings object
  const settings: AppSettings = {
    score_on_time: 100,
    score_late:    0,
    app_name:      'TaskFlow',
    company_name:  'My Company',
  }
  for (const row of settingsResult.data ?? []) {
    const val   = typeof row.value === 'string' ? row.value : JSON.stringify(row.value)
    const clean = val.replace(/^"|"$/g, '')
    if (row.key === 'score_on_time') settings.score_on_time = Number(clean)
    if (row.key === 'score_late')    settings.score_late    = Number(clean)
    if (row.key === 'app_name')      settings.app_name      = clean
    if (row.key === 'company_name')  settings.company_name  = clean
  }

  // Count employees per department
  const employeeCounts: Record<string, number> = {}
  for (const row of empCountResult.data ?? []) {
    if (row.department_id) {
      employeeCounts[row.department_id] = (employeeCounts[row.department_id] ?? 0) + 1
    }
  }

  return (
    <div>
      <Header title="Settings" description="Configure application, departments, and scoring rules" />
      <div className="p-6 max-w-2xl space-y-8">
        <DepartmentsClient
          departments={(deptsResult.data ?? []) as Department[]}
          employeeCounts={employeeCounts}
        />
        <SettingsClient settings={settings} />
      </div>
    </div>
  )
}
