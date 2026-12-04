import * as React from 'react'
import { render } from '@react-email/components'
import { supabaseAdmin } from '@/integrations/supabase/client.server'
import { TEMPLATES } from '@/lib/email-templates/registry'

const SITE_NAME = 'remotesheregroup'
const SENDER_DOMAIN = 'mail.remotespheregroup.com'
const FROM_DOMAIN = 'remotespheregroup.com'
const ADMIN_RECIPIENT_FALLBACK = 'warav91money@gmail.com'

async function resolveAdminRecipients(): Promise<string[]> {
  const recipients = new Set<string>()
  try {
    const { data: settings } = await supabaseAdmin
      .from('admin_settings')
      .select('owner_email, notification_email')
      .eq('id', 1)
      .maybeSingle()
    if (settings?.notification_email) recipients.add(settings.notification_email.toLowerCase())
    if (settings?.owner_email) recipients.add(settings.owner_email.toLowerCase())
  } catch {}
  try {
    const { data: admins } = await supabaseAdmin
      .from('user_roles')
      .select('user_id')
      .eq('role', 'admin')
    const ids = (admins ?? []).map((r) => r.user_id).filter(Boolean)
    if (ids.length) {
      const { data: profs } = await supabaseAdmin
        .from('profiles')
        .select('email')
        .in('id', ids)
      ;(profs ?? []).forEach((p) => { if (p.email) recipients.add(p.email.toLowerCase()) })
    }
  } catch {}
  if (recipients.size === 0) recipients.add(ADMIN_RECIPIENT_FALLBACK)
  return Array.from(recipients)
}

function generateToken(): string {
  const bytes = new Uint8Array(32)
  crypto.getRandomValues(bytes)
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('')
}

export interface AdminOrderAlertData {
  orderId: string
  customerName: string
  customerEmail: string
  customerPhone: string
  address: string
  subtotal: number
  itemsSummary: string
}

/** Fire-and-forget admin alert. Never throws. */
export async function notifyAdminNewOrder(data: AdminOrderAlertData): Promise<void> {
  return sendAdminAlert('new-order-alert', data as unknown as Record<string, unknown>)
}

/** Fire-and-forget admin alert for any registered admin template. Never throws. */
export async function sendAdminAlert(templateName: string, data: Record<string, unknown>): Promise<void> {
  try {
    const template = TEMPLATES[templateName]
    if (!template) return

    const recipients = await resolveAdminRecipients()
    const element = React.createElement(template.component, data as any)
    const html = await render(element)
    const text = await render(element, { plainText: true })
    const subject =
      typeof template.subject === 'function' ? template.subject(data as any) : template.subject

    for (const recipient of recipients) {
      try {
        const messageId = crypto.randomUUID()
        const normalizedEmail = recipient.toLowerCase()

        let unsubscribeToken: string
        const { data: existing } = await supabaseAdmin
          .from('email_unsubscribe_tokens')
          .select('token, used_at')
          .eq('email', normalizedEmail)
          .maybeSingle()

        if (existing && !existing.used_at) {
          unsubscribeToken = existing.token
        } else {
          unsubscribeToken = generateToken()
          await supabaseAdmin
            .from('email_unsubscribe_tokens')
            .upsert(
              { token: unsubscribeToken, email: normalizedEmail },
              { onConflict: 'email', ignoreDuplicates: true },
            )
          const { data: stored } = await supabaseAdmin
            .from('email_unsubscribe_tokens')
            .select('token')
            .eq('email', normalizedEmail)
            .maybeSingle()
          if (stored?.token) unsubscribeToken = stored.token
        }

        await supabaseAdmin.from('email_send_log').insert({
          message_id: messageId,
          template_name: templateName,
          recipient_email: recipient,
          status: 'pending',
        })

        await supabaseAdmin.rpc('enqueue_email', {
          queue_name: 'transactional_emails',
          payload: {
            message_id: messageId,
            to: recipient,
            from: `${SITE_NAME} <noreply@${FROM_DOMAIN}>`,
            sender_domain: SENDER_DOMAIN,
            subject,
            html,
            text,
            purpose: 'transactional',
            label: templateName,
            idempotency_key: messageId,
            unsubscribe_token: unsubscribeToken,
            queued_at: new Date().toISOString(),
          },
        })
      } catch (innerErr) {
        console.warn('sendAdminAlert recipient failed:', recipient, innerErr)
      }
    }
  } catch (err) {
    console.warn('sendAdminAlert failed:', err)
  }
}
