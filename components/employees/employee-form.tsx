'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent } from '@/components/ui/card'
import type { Employee, Department } from '@/lib/types'

interface EmployeeFormProps {
  action:      (prevState: unknown, formData: FormData) => Promise<unknown>
  employee?:   Employee | null
  departments: Department[]
  mode:        'create' | 'edit'
}

function SubmitButton({ mode }: { mode: 'create' | 'edit' }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending}>
      {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      {mode === 'create' ? 'Create Employee' : 'Save Changes'}
    </Button>
  )
}

export function EmployeeForm({ action, employee, departments, mode }: EmployeeFormProps) {
  const [state, formAction] = useActionState(
    action as (prev: unknown, fd: FormData) => Promise<{ error?: string; success?: boolean }>,
    undefined
  )

  return (
    <form action={formAction} className="space-y-6">
      {employee && (
        <>
          <input type="hidden" name="employee_id" value={employee.id} />
          <input type="hidden" name="profile_id"  value={employee.profile_id} />
        </>
      )}

      {state?.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="pt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Personal Information */}
          <div className="space-y-2">
            <Label htmlFor="full_name">Full Name *</Label>
            <Input
              id="full_name"
              name="full_name"
              defaultValue={employee?.profile?.full_name ?? ''}
              placeholder="John Doe"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email *</Label>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={employee?.profile?.email ?? ''}
              placeholder="john@company.com"
              required
              readOnly={mode === 'edit'}
              className={mode === 'edit' ? 'bg-muted cursor-not-allowed' : ''}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              defaultValue={employee?.phone ?? ''}
              placeholder="+1 555 000 0000"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="designation">Designation *</Label>
            <Input
              id="designation"
              name="designation"
              defaultValue={employee?.designation ?? ''}
              placeholder="Software Engineer"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="department_id">Department</Label>
            <Select name="department_id" defaultValue={employee?.department_id ?? ''}>
              <SelectTrigger id="department_id">
                <SelectValue placeholder="Select department" />
              </SelectTrigger>
              <SelectContent>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="date_joined">Date Joined *</Label>
            <Input
              id="date_joined"
              name="date_joined"
              type="date"
              defaultValue={employee?.date_joined ?? new Date().toISOString().split('T')[0]}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="role">Role *</Label>
            <Select name="role" defaultValue={employee?.profile?.role ?? 'employee'}>
              <SelectTrigger id="role">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="employee">Employee</SelectItem>
                <SelectItem value="manager">Manager</SelectItem>
                <SelectItem value="super_admin">Super Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="status">Status</Label>
            <Select name="status" defaultValue={employee?.status ?? 'active'}>
              <SelectTrigger id="status">
                <SelectValue placeholder="Select status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => history.back()}>
          Cancel
        </Button>
        <SubmitButton mode={mode} />
      </div>
    </form>
  )
}
