import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Plus, UserCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Card, CardContent } from '@/components/ui/card'
import { DeleteEmployeeButton } from '@/components/employees/delete-employee-button'
import { formatDate, getInitials } from '@/lib/utils'
import type { Employee } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function EmployeesPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['super_admin', 'manager'].includes(profile.role)) {
    redirect('/dashboard')
  }

  const { data: employees } = await supabase
    .from('employees')
    .select(`
      *,
      profile:profiles(id, full_name, email, role, avatar_url),
      department:departments(name)
    `)
    .order('created_at', { ascending: false })

  const list = (employees ?? []) as (Employee & { profile: { full_name: string; email: string; role: string; avatar_url: string | null }; department: { name: string } | null })[]

  const activeCount   = list.filter((e) => e.status === 'active').length
  const inactiveCount = list.filter((e) => e.status === 'inactive').length

  return (
    <div>
      <Header
        title="Employees"
        description={`${list.length} total · ${activeCount} active · ${inactiveCount} inactive`}
        actions={
          <Button asChild size="sm">
            <Link href="/employees/new"><Plus className="mr-2 h-4 w-4" />Add Employee</Link>
          </Button>
        }
      />

      <div className="p-6">
        {list.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <UserCheck className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No employees yet</h3>
              <p className="text-muted-foreground mb-4">Get started by adding your first team member.</p>
              <Button asChild><Link href="/employees/new"><Plus className="mr-2 h-4 w-4" />Add Employee</Link></Button>
            </CardContent>
          </Card>
        ) : (
          <div className="rounded-md border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Designation</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.map((emp) => (
                  <TableRow key={emp.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={emp.profile?.avatar_url ?? undefined} />
                          <AvatarFallback className="text-xs">
                            {getInitials(emp.profile?.full_name ?? '?')}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-sm">{emp.profile?.full_name}</p>
                          <p className="text-xs text-muted-foreground">{emp.profile?.email}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded">
                        {emp.employee_code}
                      </code>
                    </TableCell>
                    <TableCell className="text-sm">{emp.department?.name ?? '—'}</TableCell>
                    <TableCell className="text-sm">{emp.designation}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs capitalize">
                        {emp.profile?.role?.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(emp.date_joined)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={emp.status === 'active' ? 'success' : 'secondary'}
                        className="capitalize"
                      >
                        {emp.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/employees/${emp.id}`}>View</Link>
                        </Button>
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/employees/${emp.id}/edit`}>Edit</Link>
                        </Button>
                        <DeleteEmployeeButton
                          employeeId={emp.id}
                          employeeName={emp.profile?.full_name ?? 'this employee'}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  )
}
