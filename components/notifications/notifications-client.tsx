'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { Bell, CheckCheck, CheckSquare, Clock, AlertCircle, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { formatDateTime } from '@/lib/utils'
import type { Notification, NotificationType } from '@/lib/types'

const TYPE_ICONS: Record<NotificationType, React.ReactNode> = {
  task_assigned: <CheckSquare className="h-4 w-4 text-blue-500"  />,
  due_tomorrow:  <Clock className="h-4 w-4 text-orange-500" />,
  overdue:       <AlertCircle className="h-4 w-4 text-red-500" />,
  general:       <Info className="h-4 w-4 text-muted-foreground" />,
}

interface Props { notifications: Notification[] }

export function NotificationsClient({ notifications: initial }: Props) {
  const [items, setItems]   = useState(initial)
  const [isPending, startT] = useTransition()
  const router              = useRouter()
  const supabase            = createClient()

  const unread = items.filter((n) => !n.is_read)

  async function markRead(id: string) {
    await supabase.from('notifications').update({ is_read: true }).eq('id', id)
    setItems((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true } : n))
    router.refresh()
  }

  async function markAllRead() {
    startT(async () => {
      const ids = unread.map((n) => n.id)
      if (ids.length === 0) return
      await supabase.from('notifications').update({ is_read: true }).in('id', ids)
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
      router.refresh()
    })
  }

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4" />
          <span className="text-sm font-medium">{items.length} notifications</span>
          {unread.length > 0 && (
            <Badge variant="destructive">{unread.length} unread</Badge>
          )}
        </div>
        {unread.length > 0 && (
          <Button variant="ghost" size="sm" onClick={markAllRead} disabled={isPending}>
            <CheckCheck className="mr-2 h-4 w-4" /> Mark all read
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Bell className="h-12 w-12 text-muted-foreground mb-4" />
            <p className="text-muted-foreground">You&apos;re all caught up!</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <div
              key={n.id}
              className={`flex items-start gap-3 p-4 rounded-lg border bg-card transition-colors cursor-pointer hover:bg-muted/50 ${
                !n.is_read ? 'border-l-4 border-l-primary' : ''
              }`}
              onClick={() => !n.is_read && markRead(n.id)}
            >
              <div className="shrink-0 mt-0.5">{TYPE_ICONS[n.type]}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className={`text-sm ${!n.is_read ? 'font-semibold' : 'font-medium'}`}>
                    {n.title}
                  </p>
                  {!n.is_read && (
                    <span className="shrink-0 h-2 w-2 rounded-full bg-primary mt-1.5" />
                  )}
                </div>
                <p className="text-sm text-muted-foreground mt-0.5">{n.message}</p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-xs text-muted-foreground">{formatDateTime(n.created_at)}</span>
                  {n.task_id && (
                    <Link
                      href={`/tasks/${n.task_id}`}
                      className="text-xs text-primary hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      View task →
                    </Link>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
