import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { EmployeeForm } from '@/components/employees/employee-form'
import { createEmployee, getDepartments } from '@/lib/actions/employees'

export default async function NewEmployeePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['super_admin', 'manager'].includes(profile.role)) redirect('/dashboard')

  const departments = await getDepartments()

  return (
    <div>
      <Header title="Add Employee" description="Create a new team member account" />
      <div className="p-6 max-w-4xl">
        <EmployeeForm action={createEmployee} departments={departments} mode="create" />
      </div>
    </div>
  )
}
