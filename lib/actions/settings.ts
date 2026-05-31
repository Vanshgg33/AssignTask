'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

const settingsSchema = z.object({
  score_on_time: z.coerce.number().min(0, { message: 'Score must be non-negative' }),
  score_late:    z.coerce.number().min(0, { message: 'Score must be non-negative' }),
  company_name:  z.string().min(1, { message: 'Company name is required' }),
  app_name:      z.string().min(1, { message: 'App name is required' }),
})

export async function updateSettings(_prevState: unknown, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || profile.role !== 'super_admin') return { error: 'Only Super Admins can modify settings' }

  const raw = {
    score_on_time: formData.get('score_on_time'),
    score_late:    formData.get('score_late'),
    company_name:  formData.get('company_name'),
    app_name:      formData.get('app_name'),
  }

  const parsed = settingsSchema.safeParse(raw)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Validation error' }

  const updates = [
    { key: 'score_on_time', value: parsed.data.score_on_time },
    { key: 'score_late',    value: parsed.data.score_late },
    { key: 'company_name',  value: `"${parsed.data.company_name}"` },
    { key: 'app_name',      value: `"${parsed.data.app_name}"` },
  ]

  for (const update of updates) {
    await supabase
      .from('settings')
      .update({ value: update.value, updated_at: new Date().toISOString() })
      .eq('key', update.key)
  }

  revalidatePath('/settings')
  return { success: true }
}
