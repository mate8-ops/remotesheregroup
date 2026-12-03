import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

const activitySchema = z.object({ type: z.enum(['page_view', 'site_exit']) }).strict()

export const Route = createFileRoute('/api/public/site-activity')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const origin = request.headers.get('origin')
        try {
          if (!origin || new URL(origin).origin !== new URL(request.url).origin) {
            return Response.json({ error: 'Invalid origin' }, { status: 403 })
          }
        } catch {
          return Response.json({ error: 'Invalid origin' }, { status: 403 })
        }

        const body = await request.json().catch(() => null)
        const parsed = activitySchema.safeParse(body)
        if (!parsed.success) return Response.json({ error: 'Invalid activity event' }, { status: 400 })

        const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
        const { error } = await supabaseAdmin.rpc('increment_site_activity', {
          _activity_type: parsed.data.type,
        })
        if (error) {
          console.warn('Site activity count update failed.')
          return Response.json({ error: 'Activity could not be recorded' }, { status: 500 })
        }
        return Response.json({ ok: true })
      },
    },
  },
})