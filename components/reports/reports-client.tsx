'use client'

import { useState } from 'react'
import { Download, FileSpreadsheet, FileText, BarChart2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { useToast } from '@/components/ui/use-toast'
import { formatDate, getPriorityColor, getStatusColor } from '@/lib/utils'

interface Props {
  tasks:       unknown[]
  employees:   unknown[]
  scores:      unknown[]
  companyName: string
}

type ReportType = 'employee_performance' | 'team' | 'monthly' | 'quarterly' | 'annual'

interface TaskRow {
  id: string; title: string; priority: string; status: string; weight: number;
  due_date: string | null; completed_at: string | null; created_at: string
  employee?: { employee_code: string; profile?: { full_name: string }; department?: { name: string } }
}
interface EmpRow {
  id: string; employee_code: string; designation: string; status: string
  profile?: { full_name: string; email: string }; department?: { name: string }
}
interface ScoreRow { employee_id: string; score: number; is_on_time: boolean; period_month: number; period_year: number }

export function ReportsClient({ tasks, employees, scores, companyName }: Props) {
  const [reportType, setReportType] = useState<ReportType>('team')
  const [period, setPeriod]         = useState<string>('all')
  const { toast } = useToast()

  const taskList  = tasks    as TaskRow[]
  const empList   = employees as EmpRow[]
  const scoreList = scores   as ScoreRow[]

  function getFilteredTasks() {
    if (period === 'all') return taskList
    const now   = new Date()
    const year  = now.getFullYear()
    const month = now.getMonth()

    return taskList.filter((t) => {
      const date = t.completed_at ?? t.created_at
      if (!date) return false
      const d = new Date(date)
      if (period === 'monthly')   return d.getMonth() === month && d.getFullYear() === year
      if (period === 'quarterly') {
        const q = Math.floor(month / 3)
        return Math.floor(d.getMonth() / 3) === q && d.getFullYear() === year
      }
      if (period === 'yearly') return d.getFullYear() === year
      return true
    })
  }

  function buildEmployeeReport() {
    return empList.map((emp) => {
      const empTasks  = taskList.filter((t) => t.employee?.employee_code === emp.employee_code)
      const empScores = scoreList.filter((s) => s.employee_id === emp.id)
      const totalScore = empScores.reduce((s, r) => s + Number(r.score), 0)
      return {
        'Employee Code': emp.employee_code,
        'Name':          emp.profile?.full_name ?? '—',
        'Email':         emp.profile?.email ?? '—',
        'Department':    emp.department?.name ?? '—',
        'Designation':   emp.designation,
        'Total Assigned': empTasks.length,
        'Completed':     empTasks.filter((t) => t.status === 'completed').length,
        'On Time':       empScores.filter((s) => s.is_on_time).length,
        'Late':          empScores.filter((s) => !s.is_on_time).length,
        'Total Score':   totalScore.toFixed(0),
      }
    })
  }

  function buildTaskReport() {
    return getFilteredTasks().map((t) => ({
      'Title':        t.title,
      'Priority':     t.priority,
      'Status':       t.status,
      'Weight':       t.weight,
      'Assigned To':  t.employee?.profile?.full_name ?? 'Unassigned',
      'Department':   t.employee?.department?.name ?? '—',
      'Due Date':     formatDate(t.due_date),
      'Completed At': formatDate(t.completed_at),
      'Created At':   formatDate(t.created_at),
    }))
  }

  async function exportExcel() {
    try {
      const { utils, writeFile } = await import('xlsx')
      const data  = reportType === 'employee_performance' ? buildEmployeeReport() : buildTaskReport()
      const ws    = utils.json_to_sheet(data)
      const wb    = utils.book_new()
      utils.book_append_sheet(wb, ws, 'Report')
      writeFile(wb, `taskflow-report-${reportType}-${new Date().toISOString().split('T')[0]}.xlsx`)
      toast({ title: 'Excel exported', description: 'Report downloaded successfully.', variant: 'success' })
    } catch {
      toast({ title: 'Export failed', description: 'Could not export Excel file.', variant: 'destructive' })
    }
  }

  async function exportPDF() {
    try {
      const { jsPDF } = await import('jspdf')
      const { autoTable } = await import('jspdf-autotable')
      const doc        = new jsPDF()
      const data       = reportType === 'employee_performance' ? buildEmployeeReport() : buildTaskReport()

      // Header
      doc.setFontSize(18)
      doc.text('TaskFlow Report', 14, 20)
      doc.setFontSize(10)
      doc.text(`${companyName} · Generated ${new Date().toLocaleDateString()}`, 14, 28)
      doc.text(`Report: ${reportType.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}`, 14, 35)

      if (data.length > 0) {
        autoTable(doc, {
          head:      [Object.keys(data[0])],
          body:      data.map((row) => Object.values(row).map(String)),
          startY:    42,
          styles:    { fontSize: 7 },
          headStyles:{ fillColor: [30, 41, 59] },
        })
      }

      doc.save(`taskflow-report-${reportType}-${new Date().toISOString().split('T')[0]}.pdf`)
      toast({ title: 'PDF exported', description: 'Report downloaded successfully.', variant: 'success' })
    } catch {
      toast({ title: 'Export failed', description: 'Could not export PDF file.', variant: 'destructive' })
    }
  }

  const previewData = reportType === 'employee_performance' ? buildEmployeeReport() : buildTaskReport()

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card>
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><BarChart2 className="h-4 w-4" />Report Configuration</CardTitle></CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Report Type</Label>
              <Select value={reportType} onValueChange={(v) => setReportType(v as ReportType)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="employee_performance">Employee Performance</SelectItem>
                  <SelectItem value="team">Team / All Tasks</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Period</Label>
              <Select value={period} onValueChange={setPeriod}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Time</SelectItem>
                  <SelectItem value="monthly">This Month</SelectItem>
                  <SelectItem value="quarterly">This Quarter</SelectItem>
                  <SelectItem value="yearly">This Year</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end gap-2">
              <Button onClick={exportExcel} variant="outline" className="flex-1">
                <FileSpreadsheet className="mr-2 h-4 w-4 text-green-600" />
                Excel
              </Button>
              <Button onClick={exportPDF} variant="outline" className="flex-1">
                <FileText className="mr-2 h-4 w-4 text-red-600" />
                PDF
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Preview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Preview ({previewData.length} records)</CardTitle>
            <div className="flex gap-2">
              <Button onClick={exportExcel} size="sm" variant="outline">
                <Download className="mr-2 h-3 w-3" /> Export Excel
              </Button>
              <Button onClick={exportPDF} size="sm">
                <Download className="mr-2 h-3 w-3" /> Export PDF
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {previewData.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No data available for the selected filters.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    {Object.keys(previewData[0]).map((k) => <TableHead key={k}>{k}</TableHead>)}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewData.slice(0, 20).map((row, i) => (
                    <TableRow key={i}>
                      {Object.values(row).map((v, j) => (
                        <TableCell key={j} className="text-sm whitespace-nowrap">{String(v)}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {previewData.length > 20 && (
                <p className="text-xs text-muted-foreground text-center mt-3">
                  Showing 20 of {previewData.length} records. Export for full data.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
