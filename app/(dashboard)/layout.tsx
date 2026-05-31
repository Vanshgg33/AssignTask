import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/layout/sidebar'
import type { Profile } from '@/lib/types'

async function getProfileAndUnreadCount() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [profileResult, notifResult] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('notifications').select('id', { count: 'exact' }).eq('user_id', user.id).eq('is_read', false),
  ])

  if (!profileResult.data) redirect('/login')

  return {
    profile:     profileResult.data as Profile,
    unreadCount: notifResult.count ?? 0,
  }
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { profile, unreadCount } = await getProfileAndUnreadCount()

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <Sidebar profile={profile} unreadCount={unreadCount} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
