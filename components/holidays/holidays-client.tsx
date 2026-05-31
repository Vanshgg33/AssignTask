'use client'

import { useActionState, useTransition, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { Plus, Pencil, Trash2, CalendarOff, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { createHoliday, updateHoliday, deleteHoliday } from '@/lib/actions/holidays'
import { useToast } from '@/components/ui/use-toast'
import { formatDate } from '@/lib/utils'
import type { Holiday } from '@/lib/types'

interface Props { holidays: Holiday[]; canEdit: boolean }

function FormSubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending}>
      {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      {label}
    </Button>
  )
}

function HolidayForm({
  action,
  holiday,
  onClose,
}: {
  action: (prev: unknown, fd: FormData) => Promise<unknown>
  holiday?: Holiday
  onClose: () => void
}) {
  const [state, formAction] = useActionState(async (prev: unknown, fd: FormData) => {
    const result = await action(prev, fd) as { error?: string; success?: boolean }
    if (result.success) onClose()
    return result
  }, undefined)

  return (
    <form action={formAction} className="space-y-4">
      {holiday && <input type="hidden" name="id" value={holiday.id} />}
      {(state as { error?: string })?.error && (
        <Alert variant="destructive"><AlertDescription>{(state as { error?: string }).error}</AlertDescription></Alert>
      )}
      <div className="space-y-2">
        <Label htmlFor="name">Holiday Name *</Label>
        <Input id="name" name="name" defaultValue={holiday?.name ?? ''} placeholder="e.g. Independence Day" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="holiday_date">Date *</Label>
        <Input id="holiday_date" name="holiday_date" type="date" defaultValue={holiday?.holiday_date ?? ''} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="description">Description</Label>
        <Textarea id="description" name="description" defaultValue={holiday?.description ?? ''} rows={2} />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <FormSubmitButton label={holiday ? 'Save Changes' : 'Add Holiday'} />
      </DialogFooter>
    </form>
  )
}

export function HolidaysClient({ holidays, canEdit }: Props) {
  const [open, setOpen]         = useState(false)
  const [editHoliday, setEdit]  = useState<Holiday | null>(null)
  const [isPending, startTrans] = useTransition()
  const { toast } = useToast()

  async function handleDelete(id: string) {
    startTrans(async () => {
      const r = await deleteHoliday(id) as { error?: string }
      if (r.error) toast({ title: 'Error', description: r.error, variant: 'destructive' })
      else toast({ title: 'Holiday deleted', variant: 'success' })
    })
  }

  const upcoming = holidays.filter((h) => new Date(h.holiday_date) >= new Date())
  const past     = holidays.filter((h) => new Date(h.holiday_date) < new Date())

  return (
    <div className="space-y-6">
      {canEdit && (
        <div className="flex justify-end">
          <Dialog open={open && !editHoliday} onOpenChange={(v) => { setOpen(v); if (!v) setEdit(null) }}>
            <DialogTrigger asChild>
              <Button size="sm" onClick={() => { setEdit(null); setOpen(true) }}>
                <Plus className="mr-2 h-4 w-4" /> Add Holiday
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Add Holiday</DialogTitle></DialogHeader>
              <HolidayForm action={createHoliday} onClose={() => setOpen(false)} />
            </DialogContent>
          </Dialog>
        </div>
      )}

      {/* Edit Dialog */}
      <Dialog open={!!editHoliday} onOpenChange={(v) => { if (!v) setEdit(null) }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Holiday</DialogTitle></DialogHeader>
          {editHoliday && (
            <HolidayForm action={updateHoliday} holiday={editHoliday} onClose={() => setEdit(null)} />
          )}
        </DialogContent>
      </Dialog>

      {/* Upcoming */}
      <Card>
        <CardContent className="pt-6">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <CalendarOff className="h-4 w-4 text-primary" />
            Upcoming Holidays ({upcoming.length})
          </h3>
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No upcoming holidays.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Holiday</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Description</TableHead>
                  {canEdit && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {upcoming.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="font-medium text-sm">{h.name}</TableCell>
                    <TableCell className="text-sm">{formatDate(h.holiday_date)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{h.description ?? '—'}</TableCell>
                    {canEdit && (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setEdit(h)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDelete(h.id)} disabled={isPending}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Past */}
      {past.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <h3 className="text-sm font-semibold mb-4 text-muted-foreground">Past Holidays ({past.length})</h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Holiday</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Description</TableHead>
                  {canEdit && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {past.map((h) => (
                  <TableRow key={h.id} className="opacity-60">
                    <TableCell className="text-sm">{h.name}</TableCell>
                    <TableCell className="text-sm">{formatDate(h.holiday_date)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{h.description ?? '—'}</TableCell>
                    {canEdit && (
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(h.id)} disabled={isPending}>
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
