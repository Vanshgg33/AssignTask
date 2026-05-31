'use client'

import { useActionState, useTransition, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { Plus, Trash2, Building2, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { createDepartment, deleteDepartment } from '@/lib/actions/employees'
import { useToast } from '@/components/ui/use-toast'
import type { Department } from '@/lib/types'

interface Props {
  departments:    Department[]
  employeeCounts: Record<string, number>
}

function AddButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" size="sm" disabled={pending}>
      {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
      Add
    </Button>
  )
}

export function DepartmentsClient({ departments, employeeCounts }: Props) {
  const [open, setOpen]          = useState(false)
  const [deleteId, setDeleteId]  = useState<string | null>(null)
  const [isPending, startTrans]  = useTransition()
  const { toast } = useToast()

  const [addState, addAction] = useActionState(
    async (prev: unknown, fd: FormData) => {
      const result = await createDepartment(prev, fd) as { error?: string; success?: boolean }
      if (result.success) {
        setOpen(false)
        toast({ title: 'Department created', variant: 'success' })
      }
      return result
    },
    undefined
  )

  function handleDelete(id: string) {
    setDeleteId(id)
    startTrans(async () => {
      const result = await deleteDepartment(id) as { error?: string; success?: boolean }
      setDeleteId(null)
      if (result.error) {
        toast({ title: 'Cannot delete', description: result.error, variant: 'destructive' })
      } else {
        toast({ title: 'Department deleted', variant: 'success' })
      }
    })
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Departments</CardTitle>
            <CardDescription>Manage your company&apos;s departments</CardDescription>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="mr-2 h-4 w-4" />Add Department</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Department</DialogTitle>
              </DialogHeader>
              <form action={addAction} className="space-y-4">
                {addState?.error && (
                  <Alert variant="destructive">
                    <AlertDescription>{addState.error}</AlertDescription>
                  </Alert>
                )}
                <div className="space-y-2">
                  <Label htmlFor="dept-name">Department Name *</Label>
                  <Input
                    id="dept-name"
                    name="name"
                    placeholder="e.g. Engineering"
                    required
                    autoFocus
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dept-desc">Description</Label>
                  <Textarea
                    id="dept-desc"
                    name="description"
                    placeholder="What does this department do?"
                    rows={2}
                  />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                  <AddButton />
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>

      <CardContent>
        {departments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <Building2 className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="text-sm text-muted-foreground">No departments yet. Add your first one above.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {departments.map((dept) => {
              const count       = employeeCounts[dept.id] ?? 0
              const isDeleting  = isPending && deleteId === dept.id

              return (
                <div
                  key={dept.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg border bg-background hover:bg-muted/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{dept.name}</p>
                      {dept.description && (
                        <p className="text-xs text-muted-foreground truncate">{dept.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <Badge variant="secondary" className="text-xs">
                      {count} {count === 1 ? 'employee' : 'employees'}
                    </Badge>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      disabled={isDeleting}
                      onClick={() => handleDelete(dept.id)}
                      title={count > 0 ? 'Reassign employees before deleting' : 'Delete department'}
                    >
                      {isDeleting
                        ? <Loader2 className="h-4 w-4 animate-spin" />
                        : <Trash2 className="h-4 w-4" />
                      }
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
