import { redirect } from 'next/navigation'
import { Trophy, Medal, Award, TrendingUp } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Progress } from '@/components/ui/progress'
import { getInitials } from '@/lib/utils'
import type { LeaderboardEntry } from '@/lib/types'

export const dynamic = 'force-dynamic'

async function getLeaderboard(
  supabase: Awaited<ReturnType<typeof createClient>>,
  period: 'monthly' | 'quarterly' | 'yearly' | 'all_time'
): Promise<LeaderboardEntry[]> {
  const now = new Date()

  let scoresQuery = supabase
    .from('performance_scores')
    .select(`
      employee_id, score, is_on_time, period_month, period_year,
      employee:employees(
        id, employee_code, designation,
        profile:profiles(full_name),
        department:departments(name)
      )
    `)

  if (period === 'monthly') {
    scoresQuery = scoresQuery
      .eq('period_month', now.getMonth() + 1)
      .eq('period_year', now.getFullYear())
  } else if (period === 'quarterly') {
    const quarter = Math.floor(now.getMonth() / 3)
    const months  = [quarter * 3 + 1, quarter * 3 + 2, quarter * 3 + 3]
    scoresQuery = scoresQuery
      .in('period_month', months)
      .eq('period_year', now.getFullYear())
  } else if (period === 'yearly') {
    scoresQuery = scoresQuery.eq('period_year', now.getFullYear())
  }

  const { data: scores } = await scoresQuery

  // Get all tasks for assignment counts
  const { data: tasks } = await supabase
    .from('tasks')
    .select('assigned_to, status, completed_at, due_date')

  // Build leaderboard from tasks + scores
  const { data: allEmployees } = await supabase
    .from('employees')
    .select(`
      id, employee_code, designation, status,
      profile:profiles(full_name),
      department:departments(name)
    `)
    .eq('status', 'active')

  if (!allEmployees) return []

  const leaderboard: LeaderboardEntry[] = allEmployees.map((emp) => {
    const empTasks  = (tasks ?? []).filter((t) => t.assigned_to === emp.id)
    const empScores = (scores ?? []).filter((s) => s.employee_id === emp.id)

    return {
      employee_id:       emp.id,
      employee_code:     emp.employee_code,
      full_name:         (emp.profile as unknown as { full_name: string })?.full_name ?? '—',
      department:        (emp.department as unknown as { name: string } | null)?.name ?? null,
      designation:       emp.designation,
      total_assigned:    empTasks.length,
      total_completed:   empTasks.filter((t) => t.status === 'completed').length,
      completed_on_time: empScores.filter((s) => s.is_on_time).length,
      completed_late:    empScores.filter((s) => !s.is_on_time).length,
      total_score:       empScores.reduce((s, r) => s + Number(r.score), 0),
    }
  })

  return leaderboard
    .sort((a, b) => b.total_score - a.total_score)
    .filter((e) => e.total_assigned > 0)
}

export default async function LeaderboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [monthly, quarterly, yearly, allTime] = await Promise.all([
    getLeaderboard(supabase, 'monthly'),
    getLeaderboard(supabase, 'quarterly'),
    getLeaderboard(supabase, 'yearly'),
    getLeaderboard(supabase, 'all_time'),
  ])

  function RankBadge({ rank }: { rank: number }) {
    if (rank === 1) return <Trophy className="h-5 w-5 text-yellow-500" />
    if (rank === 2) return <Medal className="h-5 w-5 text-slate-400" />
    if (rank === 3) return <Medal className="h-5 w-5 text-amber-600" />
    return <span className="text-sm font-medium text-muted-foreground w-5 text-center">{rank}</span>
  }

  function LeaderboardTable({ data }: { data: LeaderboardEntry[] }) {
    const maxScore = data[0]?.total_score ?? 1

    if (data.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center py-16">
          <Trophy className="h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground">No data for this period yet.</p>
        </div>
      )
    }

    return (
      <div className="space-y-3">
        {/* Top 3 podium */}
        {data.length >= 3 && (
          <div className="grid grid-cols-3 gap-4 mb-6">
            {[data[1], data[0], data[2]].map((entry, idx) => {
              if (!entry) return <div key={idx} />
              const actualRank = entry === data[0] ? 1 : entry === data[1] ? 2 : 3
              const heights    = ['h-24', 'h-32', 'h-20']
              return (
                <div key={entry.employee_id} className={`flex flex-col items-center justify-end ${heights[idx]}`}>
                  <Avatar className="h-10 w-10 mb-2">
                    <AvatarFallback className="text-sm">{getInitials(entry.full_name)}</AvatarFallback>
                  </Avatar>
                  <p className="text-xs font-semibold text-center truncate w-full px-1">{entry.full_name.split(' ')[0]}</p>
                  <div className={`w-full rounded-t-md flex items-center justify-center mt-2 ${
                    actualRank === 1 ? 'bg-yellow-100 dark:bg-yellow-900/30 border-2 border-yellow-400 h-12' :
                    actualRank === 2 ? 'bg-slate-100 dark:bg-slate-800 border-2 border-slate-400 h-10' :
                    'bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-500 h-8'
                  }`}>
                    <RankBadge rank={actualRank} />
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-12">#</TableHead>
              <TableHead>Employee</TableHead>
              <TableHead className="text-center">Assigned</TableHead>
              <TableHead className="text-center">Completed</TableHead>
              <TableHead className="text-center">On Time</TableHead>
              <TableHead className="text-center">Late</TableHead>
              <TableHead>Score</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.map((entry, i) => (
              <TableRow key={entry.employee_id} className={i < 3 ? 'bg-muted/30' : ''}>
                <TableCell>
                  <div className="flex items-center justify-center">
                    <RankBadge rank={i + 1} />
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="text-xs">{getInitials(entry.full_name)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-medium">{entry.full_name}</p>
                      <p className="text-xs text-muted-foreground">{entry.department ?? entry.designation}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-center text-sm">{entry.total_assigned}</TableCell>
                <TableCell className="text-center text-sm">{entry.total_completed}</TableCell>
                <TableCell className="text-center">
                  <Badge variant="success">{entry.completed_on_time}</Badge>
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant={entry.completed_late > 0 ? 'destructive' : 'secondary'}>
                    {entry.completed_late}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3 min-w-[100px]">
                    <Progress
                      value={maxScore > 0 ? (entry.total_score / maxScore) * 100 : 0}
                      className="h-1.5 flex-1"
                    />
                    <span className="text-sm font-semibold w-12 text-right">
                      {entry.total_score.toFixed(0)}
                    </span>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    )
  }

  return (
    <div>
      <Header title="Leaderboard" description="Team performance rankings" />

      <div className="p-6">
        <Tabs defaultValue="monthly">
          <TabsList className="mb-6">
            <TabsTrigger value="monthly">This Month</TabsTrigger>
            <TabsTrigger value="quarterly">This Quarter</TabsTrigger>
            <TabsTrigger value="yearly">This Year</TabsTrigger>
            <TabsTrigger value="all_time">All Time</TabsTrigger>
          </TabsList>

          <TabsContent value="monthly">
            <Card><CardContent className="pt-6"><LeaderboardTable data={monthly} /></CardContent></Card>
          </TabsContent>
          <TabsContent value="quarterly">
            <Card><CardContent className="pt-6"><LeaderboardTable data={quarterly} /></CardContent></Card>
          </TabsContent>
          <TabsContent value="yearly">
            <Card><CardContent className="pt-6"><LeaderboardTable data={yearly} /></CardContent></Card>
          </TabsContent>
          <TabsContent value="all_time">
            <Card><CardContent className="pt-6"><LeaderboardTable data={allTime} /></CardContent></Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
