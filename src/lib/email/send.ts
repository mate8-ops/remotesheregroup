import { supabase } from '@/integrations/supabase/client'

export interface SendTransactionalEmailParams {
  templateName: string
  recipientEmail: string
  idempotencyKey?: string
  templateData?: Record<string, any>
}

/** Fire-and-forget transactional email send. Never throws to callers. */
export async function sendTransactionalEmail(params: SendTransactionalEmailParams) {
  try {
    const { data } = await supabase.auth.getSession()
    const headers: Record<string, string> = { 'Content-Type': 'application/json' }
    if (data.session?.access_token) headers.Authorization = `Bearer ${data.session.access_token}`
    const res = await fetch('/lovable/email/transactional/send', {
      method: 'POST',
      headers,
      body: JSON.stringify(params),
    })
    if (!res.ok) console.warn('sendTransactionalEmail non-ok:', res.status)
    const result = await res.json().catch(() => null)
    return res.ok && result?.success === true
  } catch (err) {
    console.warn('sendTransactionalEmail failed:', err)
    return false
  }
}
