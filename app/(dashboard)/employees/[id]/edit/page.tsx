import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { EmployeeForm } from '@/components/employees/employee-form'
import { updateEmployee, getDepartments } from '@/lib/actions/employees'
import type { Employee } from '@/lib/types'

interface Props { params: Promise<{ id: string }> }

export default async function EditEmployeePage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['super_admin', 'manager'].includes(profile.role)) redirect('/dashboard')

  const [empResult, departments] = await Promise.all([
    supabase.from('employees').select('*, profile:profiles(*), department:departments(*)').eq('id', id).single(),
    getDepartments(),
  ])

  if (!empResult.data) notFound()

  return (
    <div>
      <Header title="Edit Employee" />
      <div className="p-6 max-w-4xl">
        <EmployeeForm
          action={updateEmployee}
          employee={empResult.data as Employee}
          departments={departments}
          mode="edit"
        />
      </div>
    </div>
  )
}
