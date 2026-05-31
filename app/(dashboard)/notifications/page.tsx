import { redirect } from 'next/navigation'
import { Bell } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { NotificationsClient } from '@/components/notifications/notifications-client'
import type { Notification } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function NotificationsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: notifications } = await supabase
    .from('notifications')
    .select('*, task:tasks(id, title)')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(100)

  return (
    <div>
      <Header title="Notifications" />
      <div className="p-6">
        <NotificationsClient notifications={(notifications ?? []) as Notification[]} />
      </div>
    </div>
  )
}
