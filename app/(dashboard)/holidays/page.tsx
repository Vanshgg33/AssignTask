import { redirect } from 'next/navigation'
import { CalendarOff } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { Card, CardContent } from '@/components/ui/card'
import { HolidaysClient } from '@/components/holidays/holidays-client'
import type { Holiday } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function HolidaysPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile }  = await supabase.from('profiles').select('role').eq('id', user.id).single()
  const isManager          = profile?.role === 'super_admin' || profile?.role === 'manager'

  const { data: holidays } = await supabase.from('holidays').select('*').order('holiday_date')

  return (
    <div>
      <Header title="Holidays" description="Public holidays and company leave calendar" />
      <div className="p-6">
        <HolidaysClient
          holidays={(holidays ?? []) as Holiday[]}
          canEdit={isManager}
        />
      </div>
    </div>
  )
}
