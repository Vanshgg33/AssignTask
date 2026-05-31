'use client'

import { useActionState } from 'react'
import { useFormStatus } from 'react-dom'
import { Loader2, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import { updateSettings } from '@/lib/actions/settings'
import type { AppSettings } from '@/lib/types'

function SubmitButton() {
  const { pending } = useFormStatus()
  return (
    <Button type="submit" disabled={pending}>
      {pending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      Save Settings
    </Button>
  )
}

export function SettingsClient({ settings }: { settings: AppSettings }) {
  const [state, action] = useActionState(
    updateSettings as (prev: unknown, fd: FormData) => Promise<{ error?: string; success?: boolean }>,
    undefined
  )

  return (
    <form action={action} className="space-y-6">
      {state?.error && (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      )}
      {state?.success && (
        <Alert variant="success">
          <AlertDescription>Settings saved successfully.</AlertDescription>
        </Alert>
      )}

      {/* App Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Application Settings</CardTitle>
          <CardDescription>Basic configuration for the platform</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="app_name">Application Name</Label>
            <Input id="app_name" name="app_name" defaultValue={settings.app_name} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="company_name">Company Name</Label>
            <Input id="company_name" name="company_name" defaultValue={settings.company_name} />
            <p className="text-xs text-muted-foreground">Used in reports and email templates.</p>
          </div>
        </CardContent>
      </Card>

      {/* Scoring Engine */}
      <Card>
        <CardHeader>
          <CardTitle>Performance Scoring Rules</CardTitle>
          <CardDescription>
            Configure how task completion affects employee scores. Changes apply to future completions only.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              <strong>Score formula:</strong> Points per task = Multiplier × Task Weight
              <br />
              Example: A task with weight 2.0 completed on time earns <code>{settings.score_on_time} × 2 = {settings.score_on_time * 2}</code> points.
            </AlertDescription>
          </Alert>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="score_on_time">On-Time Completion Score</Label>
              <div className="relative">
                <Input
                  id="score_on_time"
                  name="score_on_time"
                  type="number"
                  min="0"
                  step="1"
                  defaultValue={settings.score_on_time}
                  className="pr-16"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">pts/weight</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Points earned per weight unit when completed before due date.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="score_late">Late Completion Score</Label>
              <div className="relative">
                <Input
                  id="score_late"
                  name="score_late"
                  type="number"
                  min="0"
                  step="1"
                  defaultValue={settings.score_late}
                  className="pr-16"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">pts/weight</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Points earned per weight unit when completed after due date.
              </p>
            </div>
          </div>

          <Separator />

          <div className="bg-muted rounded-md p-4 text-sm space-y-2">
            <p className="font-medium">Current Configuration Preview</p>
            <div className="grid grid-cols-2 gap-2 text-muted-foreground">
              <span>On-time completion (weight 1.0):</span>
              <span className="font-semibold text-green-600">{settings.score_on_time} points</span>
              <span>Late completion (weight 1.0):</span>
              <span className="font-semibold text-red-600">{settings.score_late} points</span>
              <span>On-time completion (weight 2.0):</span>
              <span className="font-semibold text-green-600">{settings.score_on_time * 2} points</span>
              <span>Late completion (weight 2.0):</span>
              <span className="font-semibold text-red-600">{settings.score_late * 2} points</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <SubmitButton />
      </div>
    </form>
  )
}
