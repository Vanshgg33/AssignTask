import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { Edit2, Trash2, CheckCircle, Clock, AlertCircle, User2, Calendar, Weight } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { TaskStatusActions } from '@/components/tasks/task-status-actions'
import { formatDate, formatDateTime, getStatusColor, getPriorityColor, getInitials, isHoliday } from '@/lib/utils'
import type { Task } from '@/lib/types'

export const dynamic = 'force-dynamic'

interface Props { params: Promise<{ id: string }> }

export default async function TaskDetailPage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [taskResult, profileResult, holidaysResult] = await Promise.all([
    supabase.from('tasks').select(`
      *,
      employee:employees(
        id, employee_code,
        profile:profiles(full_name, email, avatar_url)
      ),
      assigner:profiles!tasks_assigned_by_fkey(full_name)
    `).eq('id', id).single(),
    supabase.from('profiles').select('role').eq('id', user.id).single(),
    supabase.from('holidays').select('holiday_date'),
  ])

  if (!taskResult.data) notFound()

  const task      = taskResult.data as Task & {
    employee?: { employee_code: string; profile?: { full_name: string; email: string; avatar_url: string | null } }
    assigner?: { full_name: string }
  }
  const profile   = profileResult.data
  const holidays  = (holidaysResult.data ?? []) as { holiday_date: string }[]
  const isManager = profile?.role === 'super_admin' || profile?.role === 'manager'
  const isDueOnHoliday = task.due_date ? isHoliday(task.due_date, holidays) : false

  // Check if employee is the assignee
  let isAssignee = false
  if (!isManager) {
    const { data: emp } = await supabase.from('employees').select('id').eq('profile_id', user.id).single()
    isAssignee = emp?.id === task.assigned_to
  }

  const canEdit   = isManager
  const canAct    = isManager || isAssignee

  return (
    <div>
      <Header
        title="Task Detail"
        actions={
          canEdit ? (
            <div className="flex gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href={`/tasks/${id}/edit`}><Edit2 className="mr-2 h-4 w-4" />Edit</Link>
              </Button>
            </div>
          ) : undefined
        }
      />

      <div className="p-6 max-w-4xl space-y-6">
        {isDueOnHoliday && (
          <Alert variant="warning">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>
              This task is due on a public holiday. Consider adjusting the due date.
            </AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main info */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between gap-4">
                  <CardTitle className="text-xl leading-tight">{task.title}</CardTitle>
                  <div className="flex gap-2 shrink-0">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${getPriorityColor(task.priority)}`}>
                      {task.priority}
                    </span>
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${getStatusColor(task.status)}`}>
                      {task.status.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {task.description && (
                  <div>
                    <h3 className="text-sm font-medium mb-2">Description</h3>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">{task.description}</p>
                  </div>
                )}
                {task.notes && (
                  <div>
                    <h3 className="text-sm font-medium mb-2">Notes</h3>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">{task.notes}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Status Actions */}
            {canAct && task.status !== 'completed' && (
              <Card>
                <CardHeader><CardTitle className="text-base">Update Status</CardTitle></CardHeader>
                <CardContent>
                  <TaskStatusActions taskId={id} currentStatus={task.status} isManager={isManager} />
                </CardContent>
              </Card>
            )}

            {task.status === 'completed' && (
              <Card>
                <CardContent className="pt-6 flex items-center gap-3 text-green-600 dark:text-green-400">
                  <CheckCircle className="h-5 w-5" />
                  <span className="font-medium">Completed on {formatDateTime(task.completed_at)}</span>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar info */}
          <div className="space-y-4">
            <Card>
              <CardContent className="pt-6 space-y-4">
                <div>
                  <p className="text-xs text-muted-foreground mb-1">Assigned To</p>
                  {task.employee ? (
                    <div className="flex items-center gap-2">
                      <Avatar className="h-7 w-7">
                        <AvatarFallback className="text-xs">
                          {getInitials(task.employee.profile?.full_name ?? '?')}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium">{task.employee.profile?.full_name}</p>
                        <p className="text-xs text-muted-foreground">{task.employee.employee_code}</p>
                      </div>
                    </div>
                  ) : <p className="text-sm text-muted-foreground">Unassigned</p>}
                </div>

                <div>
                  <p className="text-xs text-muted-foreground mb-1">Assigned By</p>
                  <p className="text-sm">{task.assigner?.full_name ?? '—'}</p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground mb-1">Due Date</p>
                  <p className="text-sm">{formatDate(task.due_date)}</p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground mb-1">Weight</p>
                  <p className="text-sm font-medium">{task.weight}x</p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground mb-1">Created</p>
                  <p className="text-sm">{formatDate(task.created_at)}</p>
                </div>

                <div>
                  <p className="text-xs text-muted-foreground mb-1">Last Updated</p>
                  <p className="text-sm">{formatDate(task.updated_at)}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
