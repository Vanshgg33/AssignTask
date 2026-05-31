import { redirect } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle, Clock, AlertCircle, Plus, ArrowRight, ListTodo, Award, Users } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Progress } from '@/components/ui/progress'
import { formatDate, getStatusColor, getPriorityColor, getInitials } from '@/lib/utils'
import type { Task } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Sync overdue tasks
  await supabase
    .from('tasks')
    .update({ status: 'overdue' })
    .lt('due_date', new Date().toISOString())
    .in('status', ['pending', 'in_progress'])

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single()
  if (!profile) redirect('/login')

  const isManager = profile.role === 'super_admin' || profile.role === 'manager'

  if (isManager) {
    return <ManagerDashboard userId={user.id} />
  } else {
    return <EmployeeDashboard userId={user.id} profileName={profile.full_name} />
  }
}

async function ManagerDashboard({ userId }: { userId: string }) {
  const supabase = await createClient()

  const [tasksResult, employeesResult, scoresResult] = await Promise.all([
    supabase.from('tasks').select(`
      *,
      employee:employees(employee_code, profile:profiles(full_name, avatar_url))
    `).order('created_at', { ascending: false }),
    supabase.from('employees').select('id, status').eq('status', 'active'),
    supabase.from('performance_scores').select('employee_id, score, is_on_time'),
  ])

  const tasks     = (tasksResult.data ?? []) as (Task & { employee?: { employee_code: string; profile?: { full_name: string } } })[]
  const employees = employeesResult.data ?? []

  const stats = {
    total:       tasks.length,
    pending:     tasks.filter((t) => t.status === 'pending').length,
    inProgress:  tasks.filter((t) => t.status === 'in_progress').length,
    completed:   tasks.filter((t) => t.status === 'completed').length,
    overdue:     tasks.filter((t) => t.status === 'overdue').length,
    activeStaff: employees.length,
  }

  const completionRate = stats.total > 0
    ? Math.round((stats.completed / stats.total) * 100)
    : 0

  const recentTasks    = tasks.slice(0, 6)
  const urgentTasks    = tasks.filter((t) => t.priority === 'urgent' && t.status !== 'completed').slice(0, 5)
  const overdueTasks   = tasks.filter((t) => t.status === 'overdue').slice(0, 5)

  return (
    <div>
      <Header
        title="Manager Dashboard"
        description="Team overview and task management"
        actions={
          <Button asChild size="sm">
            <Link href="/tasks/new"><Plus className="mr-2 h-4 w-4" />New Task</Link>
          </Button>
        }
      />

      <div className="p-6 space-y-6">
        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { label: 'Total Tasks',    value: stats.total,      icon: ListTodo,     color: 'text-blue-500' },
            { label: 'Pending',        value: stats.pending,    icon: Clock,        color: 'text-slate-500' },
            { label: 'In Progress',    value: stats.inProgress, icon: Clock,        color: 'text-blue-500' },
            { label: 'Completed',      value: stats.completed,  icon: CheckCircle,  color: 'text-green-500' },
            { label: 'Overdue',        value: stats.overdue,    icon: AlertCircle,  color: 'text-red-500' },
            { label: 'Active Staff',   value: stats.activeStaff, icon: Users,       color: 'text-purple-500' },
          ].map(({ label, value, icon: Icon, color }) => (
            <Card key={label}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-medium text-muted-foreground">{label}</p>
                  <Icon className={`h-4 w-4 ${color}`} />
                </div>
                <p className="text-2xl font-bold">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Completion rate */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium">Overall Completion Rate</span>
              <span className="text-sm font-semibold">{completionRate}%</span>
            </div>
            <Progress value={completionRate} className="h-2" />
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Overdue Tasks */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-red-500" />
                Overdue Tasks
                {overdueTasks.length > 0 && (
                  <Badge variant="destructive" className="ml-1">{overdueTasks.length}</Badge>
                )}
              </CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/tasks?status=overdue">View All <ArrowRight className="ml-1 h-3 w-3" /></Link>
              </Button>
            </CardHeader>
            <CardContent>
              {overdueTasks.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No overdue tasks. Great work!</p>
              ) : (
                <div className="space-y-3">
                  {overdueTasks.map((task) => (
                    <Link key={task.id} href={`/tasks/${task.id}`} className="flex items-center justify-between p-3 rounded-md hover:bg-muted transition-colors">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{task.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {task.employee?.profile?.full_name ?? 'Unassigned'} · Due {formatDate(task.due_date)}
                        </p>
                      </div>
                      <span className={`shrink-0 ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${getPriorityColor(task.priority)}`}>
                        {task.priority}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Urgent Tasks */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base">Urgent Tasks</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link href="/tasks">View All <ArrowRight className="ml-1 h-3 w-3" /></Link>
              </Button>
            </CardHeader>
            <CardContent>
              {urgentTasks.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No urgent tasks pending.</p>
              ) : (
                <div className="space-y-3">
                  {urgentTasks.map((task) => (
                    <Link key={task.id} href={`/tasks/${task.id}`} className="flex items-center justify-between p-3 rounded-md hover:bg-muted transition-colors">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{task.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {task.employee?.profile?.full_name ?? 'Unassigned'} · Due {formatDate(task.due_date)}
                        </p>
                      </div>
                      <span className={`shrink-0 ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${getStatusColor(task.status)}`}>
                        {task.status.replace('_', ' ')}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent Tasks */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Recent Tasks</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/tasks">View All <ArrowRight className="ml-1 h-3 w-3" /></Link>
            </Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {recentTasks.map((task) => (
                <Link key={task.id} href={`/tasks/${task.id}`} className="flex items-center gap-3 p-3 rounded-md hover:bg-muted transition-colors">
                  <Avatar className="h-7 w-7 shrink-0">
                    <AvatarFallback className="text-[10px]">
                      {getInitials(task.employee?.profile?.full_name ?? '?')}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{task.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {task.employee?.profile?.full_name ?? 'Unassigned'} · {formatDate(task.due_date)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${getPriorityColor(task.priority)}`}>
                      {task.priority}
                    </span>
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${getStatusColor(task.status)}`}>
                      {task.status.replace('_', ' ')}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

async function EmployeeDashboard({ userId, profileName }: { userId: string; profileName: string }) {
  const supabase = await createClient()

  const { data: employee } = await supabase
    .from('employees')
    .select('id')
    .eq('profile_id', userId)
    .single()

  if (!employee) {
    return (
      <div>
        <Header title={`Welcome, ${profileName.split(' ')[0]}`} />
        <div className="p-6">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <p className="text-muted-foreground">Your employee profile is being set up. Please contact your manager.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  const [tasksResult, scoresResult] = await Promise.all([
    supabase.from('tasks').select('*').eq('assigned_to', employee.id).order('due_date', { ascending: true }),
    supabase.from('performance_scores').select('score, is_on_time').eq('employee_id', employee.id),
  ])

  const tasks  = (tasksResult.data ?? []) as Task[]
  const scores = scoresResult.data ?? []

  const totalScore  = scores.reduce((s, r) => s + Number(r.score), 0)
  const onTimeCount = scores.filter((s) => s.is_on_time).length

  const stats = {
    total:      tasks.length,
    pending:    tasks.filter((t) => t.status === 'pending').length,
    inProgress: tasks.filter((t) => t.status === 'in_progress').length,
    completed:  tasks.filter((t) => t.status === 'completed').length,
    overdue:    tasks.filter((t) => t.status === 'overdue').length,
    score:      totalScore,
  }

  const activeTasks   = tasks.filter((t) => ['pending', 'in_progress', 'overdue'].includes(t.status))
  const overdueTasks  = tasks.filter((t) => t.status === 'overdue')
  const completedRate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0

  return (
    <div>
      <Header title={`Welcome, ${profileName.split(' ')[0]}`} description="Your tasks and performance" />

      <div className="p-6 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[
            { label: 'Total Tasks',   value: stats.total,       icon: ListTodo,   color: 'text-blue-500' },
            { label: 'Pending',       value: stats.pending,     icon: Clock,      color: 'text-slate-500' },
            { label: 'In Progress',   value: stats.inProgress,  icon: Clock,      color: 'text-blue-500' },
            { label: 'Completed',     value: stats.completed,   icon: CheckCircle,color: 'text-green-500' },
            { label: 'Overdue',       value: stats.overdue,     icon: AlertCircle,color: 'text-red-500' },
            { label: 'Score',         value: stats.score.toFixed(0), icon: Award, color: 'text-amber-500' },
          ].map(({ label, value, icon: Icon, color }) => (
            <Card key={label}>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-medium text-muted-foreground">{label}</p>
                  <Icon className={`h-4 w-4 ${color}`} />
                </div>
                <p className="text-2xl font-bold">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Performance */}
          <Card>
            <CardHeader><CardTitle className="text-base flex items-center gap-2"><Award className="h-4 w-4 text-amber-500" />My Performance</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Completion Rate</span>
                <span className="font-semibold">{completedRate}%</span>
              </div>
              <Progress value={completedRate} className="h-2" />
              <div className="grid grid-cols-3 gap-4 pt-2">
                <div className="text-center">
                  <p className="text-xl font-bold text-green-500">{onTimeCount}</p>
                  <p className="text-xs text-muted-foreground">On Time</p>
                </div>
                <div className="text-center">
                  <p className="text-xl font-bold text-red-500">{scores.length - onTimeCount}</p>
                  <p className="text-xs text-muted-foreground">Late</p>
                </div>
                <div className="text-center">
                  <p className="text-xl font-bold text-amber-500">{totalScore.toFixed(0)}</p>
                  <p className="text-xs text-muted-foreground">Total Score</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Overdue */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-red-500" />
                Overdue Tasks
                {overdueTasks.length > 0 && <Badge variant="destructive">{overdueTasks.length}</Badge>}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {overdueTasks.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">No overdue tasks!</p>
              ) : (
                <div className="space-y-2">
                  {overdueTasks.map((task) => (
                    <Link key={task.id} href={`/tasks/${task.id}`} className="flex items-center justify-between p-3 rounded-md hover:bg-muted transition-colors">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{task.title}</p>
                        <p className="text-xs text-muted-foreground">Due {formatDate(task.due_date)}</p>
                      </div>
                      <span className={`shrink-0 ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${getPriorityColor(task.priority)}`}>
                        {task.priority}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Active Tasks */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">My Active Tasks</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/tasks">View All <ArrowRight className="ml-1 h-3 w-3" /></Link>
            </Button>
          </CardHeader>
          <CardContent>
            {activeTasks.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">No active tasks. Enjoy the break!</p>
            ) : (
              <div className="space-y-2">
                {activeTasks.map((task) => (
                  <Link key={task.id} href={`/tasks/${task.id}`} className="flex items-center gap-3 p-3 rounded-md hover:bg-muted transition-colors">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{task.title}</p>
                      <p className="text-xs text-muted-foreground">Due {formatDate(task.due_date)} · {task.weight}x weight</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${getPriorityColor(task.priority)}`}>
                        {task.priority}
                      </span>
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${getStatusColor(task.status)}`}>
                        {task.status.replace('_', ' ')}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
