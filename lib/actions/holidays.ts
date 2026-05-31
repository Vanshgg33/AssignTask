'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

const holidaySchema = z.object({
  name:         z.string().min(1, { message: 'Holiday name is required' }),
  holiday_date: z.string().min(1, { message: 'Date is required' }),
  description:  z.string().optional(),
})

export async function createHoliday(_prevState: unknown, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
  if (!profile || !['super_admin', 'manager'].includes(profile.role)) return { error: 'Insufficient permissions' }

  const raw = {
    name:         formData.get('name'),
    holiday_date: formData.get('holiday_date'),
    description:  formData.get('description') || undefined,
  }

  const parsed = holidaySchema.safeParse(raw)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Validation error' }

  const { error } = await supabase.from('holidays').insert({
    name:         parsed.data.name,
    holiday_date: parsed.data.holiday_date,
    description:  parsed.data.description ?? null,
  })

  if (error) return { error: error.message }
  revalidatePath('/holidays')
  return { success: true }
}

export async function updateHoliday(_prevState: unknown, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const id  = formData.get('id') as string
  const raw = {
    name:         formData.get('name'),
    holiday_date: formData.get('holiday_date'),
    description:  formData.get('description') || undefined,
  }

  const parsed = holidaySchema.safeParse(raw)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Validation error' }

  const { error } = await supabase.from('holidays').update({
    name:         parsed.data.name,
    holiday_date: parsed.data.holiday_date,
    description:  parsed.data.description ?? null,
  }).eq('id', id)

  if (error) return { error: error.message }
  revalidatePath('/holidays')
  return { success: true }
}

export async function deleteHoliday(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { error } = await supabase.from('holidays').delete().eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/holidays')
  return { success: true }
}
