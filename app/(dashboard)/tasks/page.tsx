import Link from 'next/link'
import { redirect } from 'next/navigation'
import { Plus, CheckSquare } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { formatDate, getStatusColor, getPriorityColor, getInitials } from '@/lib/utils'
import type { Task } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function TasksPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  const isManager = profile?.role === 'super_admin' || profile?.role === 'manager'

  // Sync overdue tasks server-side
  await supabase
    .from('tasks')
    .update({ status: 'overdue' })
    .lt('due_date', new Date().toISOString())
    .in('status', ['pending', 'in_progress'])

  let query = supabase
    .from('tasks')
    .select(`
      *,
      employee:employees(
        id, employee_code,
        profile:profiles(full_name, avatar_url)
      )
    `)
    .order('created_at', { ascending: false })

  // Employees only see their own tasks
  if (!isManager) {
    const { data: emp } = await supabase.from('employees').select('id').eq('profile_id', user.id).single()
    if (emp) query = query.eq('assigned_to', emp.id)
    else {
      return (
        <div>
          <Header title="Tasks" />
          <div className="p-6">
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16">
                <p className="text-muted-foreground">No employee profile found.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      )
    }
  }

  const { data: tasks } = await query
  const list = (tasks ?? []) as (Task & { employee?: { employee_code: string; profile?: { full_name: string; avatar_url: string | null } } })[]

  const byStatus = {
    all:         list,
    pending:     list.filter((t) => t.status === 'pending'),
    in_progress: list.filter((t) => t.status === 'in_progress'),
    completed:   list.filter((t) => t.status === 'completed'),
    overdue:     list.filter((t) => t.status === 'overdue'),
  }

  function TaskTable({ items }: { items: typeof list }) {
    if (items.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <CheckSquare className="h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">No tasks in this category.</p>
        </div>
      )
    }

    return (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Title</TableHead>
            {isManager && <TableHead>Assigned To</TableHead>}
            <TableHead>Priority</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Due Date</TableHead>
            <TableHead>Weight</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.map((task) => (
            <TableRow key={task.id}>
              <TableCell>
                <Link href={`/tasks/${task.id}`} className="font-medium text-sm hover:underline">
                  {task.title}
                </Link>
              </TableCell>
              {isManager && (
                <TableCell>
                  {task.employee ? (
                    <div className="flex items-center gap-2">
                      <Avatar className="h-6 w-6">
                        <AvatarFallback className="text-[10px]">
                          {getInitials(task.employee.profile?.full_name ?? '?')}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm">{task.employee.profile?.full_name}</span>
                    </div>
                  ) : <span className="text-muted-foreground text-sm">—</span>}
                </TableCell>
              )}
              <TableCell>
                <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${getPriorityColor(task.priority)}`}>
                  {task.priority}
                </span>
              </TableCell>
              <TableCell>
                <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${getStatusColor(task.status)}`}>
                  {task.status.replace('_', ' ')}
                </span>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">{formatDate(task.due_date)}</TableCell>
              <TableCell className="text-sm">{task.weight}x</TableCell>
              <TableCell className="text-right">
                <Button asChild variant="ghost" size="sm">
                  <Link href={`/tasks/${task.id}`}>View</Link>
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    )
  }

  return (
    <div>
      <Header
        title="Tasks"
        description={`${list.length} total tasks`}
        actions={
          isManager ? (
            <Button asChild size="sm">
              <Link href="/tasks/new"><Plus className="mr-2 h-4 w-4" />New Task</Link>
            </Button>
          ) : undefined
        }
      />

      <div className="p-6">
        <Tabs defaultValue="all">
          <TabsList className="mb-6">
            <TabsTrigger value="all">All ({byStatus.all.length})</TabsTrigger>
            <TabsTrigger value="pending">Pending ({byStatus.pending.length})</TabsTrigger>
            <TabsTrigger value="in_progress">In Progress ({byStatus.in_progress.length})</TabsTrigger>
            <TabsTrigger value="overdue" className="data-[state=active]:text-destructive">
              Overdue ({byStatus.overdue.length})
            </TabsTrigger>
            <TabsTrigger value="completed">Completed ({byStatus.completed.length})</TabsTrigger>
          </TabsList>

          {(['all', 'pending', 'in_progress', 'completed', 'overdue'] as const).map((tab) => (
            <TabsContent key={tab} value={tab}>
              <div className="rounded-md border bg-card">
                <TaskTable items={byStatus[tab]} />
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </div>
  )
}
