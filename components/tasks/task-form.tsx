'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { Loader2, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent } from '@/components/ui/card'
import { isHoliday } from '@/lib/utils'
import { useState } from 'react'
import type { Task, Employee, Holiday } from '@/lib/types'

interface TaskFormProps {
  action:    (prevState: unknown, formData: FormData) => Promise<unknown>
  task?:     Task | null
  employees: (Employee & { profile: { full_name: string } })[]
  holidays:  Holiday[]
  mode:      'create' | 'edit'
}

function SubmitButton({ mode }: { mode: 'create' | 'edit' }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending}>
      {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      {mode === 'create' ? 'Create Task' : 'Save Changes'}
    </Button>
  )
}

export function TaskForm({ action, task, employees, holidays, mode }: TaskFormProps) {
  const [state, formAction] = useActionState(
    action as (prev: unknown, fd: FormData) => Promise<{ error?: string; success?: boolean }>,
    undefined
  )
  const [dueDateWarning, setDueDateWarning] = useState(false)

  function handleDueDateChange(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value
    setDueDateWarning(val ? isHoliday(val, holidays) : false)
  }

  return (
    <form action={formAction} className="space-y-6">
      {task && <input type="hidden" name="task_id" value={task.id} />}

      {state?.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="pt-6 space-y-6">
          <div className="space-y-2">
            <Label htmlFor="title">Task Title *</Label>
            <Input id="title" name="title" defaultValue={task?.title ?? ''} placeholder="Enter task title" required />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              name="description"
              defaultValue={task?.description ?? ''}
              placeholder="Describe the task in detail…"
              rows={4}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="priority">Priority *</Label>
              <Select name="priority" defaultValue={task?.priority ?? 'medium'}>
                <SelectTrigger id="priority"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="weight">Weight (performance multiplier)</Label>
              <Input
                id="weight"
                name="weight"
                type="number"
                step="0.1"
                min="0.1"
                max="10"
                defaultValue={task?.weight ?? '1'}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="assigned_to">Assign To</Label>
              <Select name="assigned_to" defaultValue={task?.assigned_to ?? ''}>
                <SelectTrigger id="assigned_to"><SelectValue placeholder="Select employee" /></SelectTrigger>
                <SelectContent>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.profile?.full_name} ({emp.employee_code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="due_date">Due Date</Label>
              <Input
                id="due_date"
                name="due_date"
                type="date"
                defaultValue={task?.due_date ? task.due_date.split('T')[0] : ''}
                onChange={handleDueDateChange}
              />
              {dueDateWarning && (
                <Alert variant="warning">
                  <AlertTriangle className="h-4 w-4" />
                  <AlertDescription>
                    This date falls on a public holiday. Consider adjusting the due date.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              name="notes"
              defaultValue={task?.notes ?? ''}
              placeholder="Additional notes or instructions…"
              rows={3}
            />
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" onClick={() => history.back()}>Cancel</Button>
        <SubmitButton mode={mode} />
      </div>
    </form>
  )
}
