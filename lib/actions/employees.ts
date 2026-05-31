'use server'

import { revalidatePath } from 'next/cache'
import { createClient, createAdminClient } from '@/lib/supabase/server'
import { z } from 'zod'
import { generateEmployeeCode } from '@/lib/utils'

const employeeSchema = z.object({
  full_name:     z.string().min(2, { message: 'Name must be at least 2 characters' }),
  email:         z.string().min(1, { message: 'Email is required' }).email({ message: 'Invalid email' }),
  phone:         z.string().optional(),
  department_id: z.string().optional(),
  designation:   z.string().min(1, { message: 'Designation is required' }),
  date_joined:   z.string().min(1, { message: 'Date joined is required' }),
  role:          z.enum(['employee', 'manager', 'super_admin']),
  status:        z.enum(['active', 'inactive']).default('active'),
})

export async function createEmployee(_prevState: unknown, formData: FormData) {
  const supabase      = await createClient()
  const adminSupabase = await createAdminClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data: currentProfile } = await supabase
    .from('profiles').select('role').eq('id', user.id).single()
  if (!currentProfile || !['super_admin', 'manager'].includes(currentProfile.role)) {
    return { error: 'Insufficient permissions' }
  }

  const raw = {
    full_name:     formData.get('full_name'),
    email:         formData.get('email'),
    phone:         formData.get('phone') || undefined,
    department_id: formData.get('department_id') || undefined,
    designation:   formData.get('designation'),
    date_joined:   formData.get('date_joined'),
    role:          formData.get('role') || 'employee',
    status:        formData.get('status') || 'active',
  }

  const parsed = employeeSchema.safeParse(raw)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Validation error' }
  }

  // Create auth user
  const { data: authData, error: authError } = await adminSupabase.auth.admin.createUser({
    email:             parsed.data.email,
    password:          crypto.randomUUID(), // Temporary — user must reset via email
    email_confirm:     true,
    user_metadata: {
      full_name: parsed.data.full_name,
      role:      parsed.data.role,
    },
  })

  if (authError) return { error: authError.message }

  // Get existing employee codes for unique code generation
  const { data: existingEmployees } = await supabase
    .from('employees').select('employee_code')
  const codes = existingEmployees?.map((e) => e.employee_code) ?? []
  const employeeCode = generateEmployeeCode(codes)

  // Create employee record
  const { error: empError } = await supabase.from('employees').insert({
    profile_id:    authData.user.id,
    employee_code: employeeCode,
    department_id: parsed.data.department_id ?? null,
    designation:   parsed.data.designation,
    phone:         parsed.data.phone ?? null,
    date_joined:   parsed.data.date_joined,
    status:        parsed.data.status,
  })

  if (empError) {
    // Rollback auth user
    await adminSupabase.auth.admin.deleteUser(authData.user.id)
    return { error: empError.message }
  }

  // Send password reset email so user can set their own password
  await adminSupabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/reset-password`,
  })

  revalidatePath('/employees')
  return { success: true, employeeCode }
}

export async function updateEmployee(_prevState: unknown, formData: FormData) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const employeeId = formData.get('employee_id') as string
  const profileId  = formData.get('profile_id') as string

  const raw = {
    full_name:     formData.get('full_name'),
    email:         formData.get('email'),
    phone:         formData.get('phone') || undefined,
    department_id: formData.get('department_id') || undefined,
    designation:   formData.get('designation'),
    date_joined:   formData.get('date_joined'),
    role:          formData.get('role') || 'employee',
    status:        formData.get('status') || 'active',
  }

  const parsed = employeeSchema.safeParse(raw)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Validation error' }

  const [profileUpdate, employeeUpdate] = await Promise.all([
    supabase.from('profiles').update({
      full_name: parsed.data.full_name,
      email:     parsed.data.email,
      role:      parsed.data.role,
    }).eq('id', profileId),
    supabase.from('employees').update({
      department_id: parsed.data.department_id ?? null,
      designation:   parsed.data.designation,
      phone:         parsed.data.phone ?? null,
      date_joined:   parsed.data.date_joined,
      status:        parsed.data.status,
    }).eq('id', employeeId),
  ])

  if (profileUpdate.error) return { error: profileUpdate.error.message }
  if (employeeUpdate.error) return { error: employeeUpdate.error.message }

  revalidatePath('/employees')
  revalidatePath(`/employees/${employeeId}`)
  return { success: true }
}

export async function toggleEmployeeStatus(employeeId: string, status: 'active' | 'inactive') {
  const supabase = await createClient()
  const { error } = await supabase.from('employees').update({ status }).eq('id', employeeId)
  if (error) return { error: error.message }
  revalidatePath('/employees')
  return { success: true }
}

export async function deleteEmployee(employeeId: string) {
  const supabase      = await createClient()
  const adminSupabase = await createAdminClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['super_admin', 'manager'].includes(profile.role)) {
    return { error: 'Insufficient permissions' }
  }

  // Get the profile_id (auth user id) before deleting
  const { data: emp } = await supabase
    .from('employees')
    .select('profile_id')
    .eq('id', employeeId)
    .single()

  if (!emp) return { error: 'Employee not found' }

  // Prevent deleting yourself
  if (emp.profile_id === user.id) {
    return { error: 'You cannot delete your own account' }
  }

  // Delete the auth user — cascades to profiles → employees via FK
  const { error } = await adminSupabase.auth.admin.deleteUser(emp.profile_id)
  if (error) return { error: error.message }

  revalidatePath('/employees')
  return { success: true }
}

export async function getEmployees() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('employees')
    .select(`
      *,
      profile:profiles(*),
      department:departments(*)
    `)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

export async function getEmployee(id: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('employees')
    .select(`
      *,
      profile:profiles(*),
      department:departments(*)
    `)
    .eq('id', id)
    .single()

  if (error) throw error
  return data
}

export async function getDepartments() {
  const supabase = await createClient()
  const { data, error } = await supabase.from('departments').select('*').order('name')
  if (error) throw error
  return data
}

export async function createDepartment(_prevState: unknown, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || profile.role !== 'super_admin') return { error: 'Only Super Admins can manage departments' }

  const name        = (formData.get('name') as string)?.trim()
  const description = (formData.get('description') as string)?.trim() || null

  if (!name) return { error: 'Department name is required' }

  const { error } = await supabase.from('departments').insert({ name, description })
  if (error) {
    if (error.code === '23505') return { error: 'A department with that name already exists' }
    return { error: error.message }
  }

  revalidatePath('/settings')
  revalidatePath('/employees/new')
  return { success: true }
}

export async function deleteDepartment(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || profile.role !== 'super_admin') return { error: 'Only Super Admins can manage departments' }

  // Check if any employees are in this department
  const { count } = await supabase
    .from('employees')
    .select('id', { count: 'exact', head: true })
    .eq('department_id', id)

  if (count && count > 0) {
    return { error: `Cannot delete — ${count} employee(s) are assigned to this department. Reassign them first.` }
  }

  const { error } = await supabase.from('departments').delete().eq('id', id)
  if (error) return { error: error.message }

  revalidatePath('/settings')
  revalidatePath('/employees/new')
  return { success: true }
}
