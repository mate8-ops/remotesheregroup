import * as React from 'react'
import { render } from '@react-email/components'
import { supabaseAdmin } from '@/integrations/supabase/client.server'
import { TEMPLATES } from '@/lib/email-templates/registry'

const SITE_NAME = 'remotesheregroup'
const SENDER_DOMAIN = 'mail.remotespheregroup.com'
const FROM_DOMAIN = 'remotespheregroup.com'
const ADMIN_RECIPIENT = 'warav91money@gmail.com'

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
  try {
    const template = TEMPLATES['new-order-alert']
    if (!template) return

    const messageId = crypto.randomUUID()
    const normalizedEmail = ADMIN_RECIPIENT.toLowerCase()

    // Reuse or create an unsubscribe token (one per email)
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

    const element = React.createElement(template.component, data as any)
    const html = await render(element)
    const text = await render(element, { plainText: true })
    const subject =
      typeof template.subject === 'function' ? template.subject(data as any) : template.subject

    await supabaseAdmin.from('email_send_log').insert({
      message_id: messageId,
      template_name: 'new-order-alert',
      recipient_email: ADMIN_RECIPIENT,
      status: 'pending',
    })

    await supabaseAdmin.rpc('enqueue_email', {
      queue_name: 'transactional_emails',
      payload: {
        message_id: messageId,
        to: ADMIN_RECIPIENT,
        from: `${SITE_NAME} <noreply@${FROM_DOMAIN}>`,
        sender_domain: SENDER_DOMAIN,
        subject,
        html,
        text,
        purpose: 'transactional',
        label: 'new-order-alert',
        idempotency_key: messageId,
        unsubscribe_token: unsubscribeToken,
        queued_at: new Date().toISOString(),
      },
    })
  } catch (err) {
    console.warn('notifyAdminNewOrder failed:', err)
  }
}
