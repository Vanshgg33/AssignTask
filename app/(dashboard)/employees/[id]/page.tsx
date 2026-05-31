import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { Edit2, Mail, Phone, Calendar, Building2, Award, CheckCircle, Clock, AlertCircle } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { formatDate, formatDateTime, getInitials, getStatusColor, getPriorityColor } from '@/lib/utils'
import type { Employee, Task, PerformanceScore } from '@/lib/types'

export const dynamic = 'force-dynamic'

interface Props { params: Promise<{ id: string }> }

export default async function EmployeeDetailPage({ params }: Props) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [empResult, tasksResult, scoresResult] = await Promise.all([
    supabase
      .from('employees')
      .select('*, profile:profiles(*), department:departments(*)')
      .eq('id', id)
      .single(),
    supabase
      .from('tasks')
      .select('*')
      .eq('assigned_to', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('performance_scores')
      .select('*, task:tasks(title)')
      .eq('employee_id', id)
      .order('created_at', { ascending: false }),
  ])

  if (!empResult.data) notFound()

  const emp    = empResult.data as Employee & { profile: { full_name: string; email: string; role: string; avatar_url: string | null }; department: { name: string } | null }
  const tasks  = (tasksResult.data ?? []) as Task[]
  const scores = (scoresResult.data ?? []) as PerformanceScore[]

  const totalScore     = scores.reduce((s, r) => s + Number(r.score), 0)
  const completedTasks = tasks.filter((t) => t.status === 'completed').length
  const overdueTasks   = tasks.filter((t) => t.status === 'overdue').length
  const onTimeTasks    = scores.filter((s) => s.is_on_time).length

  return (
    <div>
      <Header
        title="Employee Profile"
        actions={
          <Button asChild size="sm">
            <Link href={`/employees/${id}/edit`}><Edit2 className="mr-2 h-4 w-4" />Edit</Link>
          </Button>
        }
      />

      <div className="p-6 space-y-6">
        {/* Profile Card */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
              <Avatar className="h-20 w-20">
                <AvatarImage src={emp.profile?.avatar_url ?? undefined} />
                <AvatarFallback className="text-2xl">
                  {getInitials(emp.profile?.full_name ?? '?')}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-3 flex-wrap">
                  <h2 className="text-2xl font-bold">{emp.profile?.full_name}</h2>
                  <Badge variant={emp.status === 'active' ? 'success' : 'secondary'} className="capitalize">
                    {emp.status}
                  </Badge>
                </div>
                <p className="text-muted-foreground">{emp.designation}</p>
                <div className="flex flex-wrap gap-4 mt-3 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1.5"><Mail className="h-4 w-4" />{emp.profile?.email}</span>
                  {emp.phone && <span className="flex items-center gap-1.5"><Phone className="h-4 w-4" />{emp.phone}</span>}
                  {emp.department && <span className="flex items-center gap-1.5"><Building2 className="h-4 w-4" />{emp.department.name}</span>}
                  <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4" />Joined {formatDate(emp.date_joined)}</span>
                </div>
              </div>
              <div className="text-right">
                <code className="text-sm bg-muted px-2 py-1 rounded font-mono">{emp.employee_code}</code>
                <p className="text-xs text-muted-foreground mt-1 capitalize">{emp.profile?.role?.replace('_', ' ')}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Total Tasks',    value: tasks.length,    icon: CheckCircle, color: 'text-blue-500' },
            { label: 'Completed',      value: completedTasks,  icon: CheckCircle, color: 'text-green-500' },
            { label: 'On Time',        value: onTimeTasks,     icon: Clock,       color: 'text-emerald-500' },
            { label: 'Performance Score', value: totalScore.toFixed(0), icon: Award, color: 'text-amber-500' },
          ].map(({ label, value, icon: Icon, color }) => (
            <Card key={label}>
              <CardContent className="pt-6 flex items-center gap-4">
                <Icon className={`h-8 w-8 ${color}`} />
                <div>
                  <p className="text-2xl font-bold">{value}</p>
                  <p className="text-xs text-muted-foreground">{label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs */}
        <Tabs defaultValue="tasks">
          <TabsList>
            <TabsTrigger value="tasks">Tasks ({tasks.length})</TabsTrigger>
            <TabsTrigger value="performance">Performance</TabsTrigger>
          </TabsList>

          <TabsContent value="tasks">
            <Card>
              <CardContent className="pt-6">
                {tasks.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No tasks assigned yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Title</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Due Date</TableHead>
                        <TableHead>Weight</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tasks.map((task) => (
                        <TableRow key={task.id}>
                          <TableCell>
                            <Link href={`/tasks/${task.id}`} className="hover:underline font-medium text-sm">
                              {task.title}
                            </Link>
                          </TableCell>
                          <TableCell>
                            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${getPriorityColor(task.priority)}`}>
                              {task.priority}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${getStatusColor(task.status)}`}>
                              {task.status.replace('_', ' ')}
                            </span>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDate(task.due_date)}
                          </TableCell>
                          <TableCell className="text-sm">{task.weight}x</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="performance">
            <Card>
              <CardContent className="pt-6">
                {scores.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No performance scores yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Task</TableHead>
                        <TableHead>Score</TableHead>
                        <TableHead>On Time</TableHead>
                        <TableHead>Period</TableHead>
                        <TableHead>Completed</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {scores.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="text-sm font-medium">
                            {(s as { task?: { title: string } }).task?.title ?? '—'}
                          </TableCell>
                          <TableCell>
                            <span className="font-semibold text-sm">{Number(s.score).toFixed(0)}</span>
                          </TableCell>
                          <TableCell>
                            <Badge variant={s.is_on_time ? 'success' : 'destructive'}>
                              {s.is_on_time ? 'On Time' : 'Late'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {new Date(s.completed_at).toLocaleString('default', { month: 'short', year: 'numeric' })}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {formatDate(s.completed_at)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
