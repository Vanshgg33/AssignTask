'use client'

import { useState, useTransition } from 'react'
import { Trash2, Loader2, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription,
  DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog'
import { deleteEmployee } from '@/lib/actions/employees'
import { useToast } from '@/components/ui/use-toast'

interface Props {
  employeeId: string
  employeeName: string
}

export function DeleteEmployeeButton({ employeeId, employeeName }: Props) {
  const [open, setOpen]         = useState(false)
  const [isPending, startTrans] = useTransition()
  const { toast } = useToast()

  function handleDelete() {
    startTrans(async () => {
      const result = await deleteEmployee(employeeId) as { error?: string; success?: boolean }
      if (result.error) {
        toast({ title: 'Cannot delete', description: result.error, variant: 'destructive' })
        setOpen(false)
      } else {
        toast({ title: 'Employee deleted', description: `${employeeName} has been removed.`, variant: 'success' })
        setOpen(false)
      }
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Delete Employee
          </DialogTitle>
          <DialogDescription>
            Are you sure you want to delete <strong>{employeeName}</strong>? This will permanently
            remove their account, all assigned tasks, and performance history. This action
            cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={isPending}>
            {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Delete Employee
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
