'use client'

import { useState, useTransition } from 'react'
import { Loader2, CheckCircle, Play, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { updateTaskStatus } from '@/lib/actions/tasks'
import { useToast } from '@/components/ui/use-toast'
import type { TaskStatus } from '@/lib/types'

interface TaskStatusActionsProps {
  taskId:        string
  currentStatus: TaskStatus
  isManager:     boolean
}

export function TaskStatusActions({ taskId, currentStatus, isManager }: TaskStatusActionsProps) {
  const [isPending, startTransition] = useTransition()
  const { toast } = useToast()

  function handleUpdate(status: TaskStatus) {
    startTransition(async () => {
      const result = await updateTaskStatus(taskId, status)
      if (result.error) {
        toast({ title: 'Error', description: result.error, variant: 'destructive' })
      } else {
        toast({ title: 'Task updated', description: `Status changed to ${status.replace('_', ' ')}`, variant: 'success' })
      }
    })
  }

  return (
    <div className="flex flex-wrap gap-2">
      {currentStatus === 'pending' && (
        <Button
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={() => handleUpdate('in_progress')}
        >
          {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
          Start Task
        </Button>
      )}

      {(currentStatus === 'pending' || currentStatus === 'in_progress' || currentStatus === 'overdue') && (
        <Button
          size="sm"
          disabled={isPending}
          onClick={() => handleUpdate('completed')}
          className="bg-green-600 hover:bg-green-700 text-white"
        >
          {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
          Mark Complete
        </Button>
      )}

      {isManager && currentStatus === 'in_progress' && (
        <Button
          variant="ghost"
          size="sm"
          disabled={isPending}
          onClick={() => handleUpdate('pending')}
        >
          <RotateCcw className="mr-2 h-4 w-4" />
          Reset to Pending
        </Button>
      )}
    </div>
  )
}
