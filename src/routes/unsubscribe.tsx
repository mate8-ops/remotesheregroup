import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { ShopHeader, ShopFooter } from '@/components/ShopChrome'

export const Route = createFileRoute('/unsubscribe')({
  validateSearch: (s: Record<string, unknown>) => ({ token: typeof s.token === 'string' ? s.token : '' }),
  head: () => ({ meta: [
    { title: 'Unsubscribe — Remote Sphere Group' },
    { name: 'description', content: 'Manage email preferences for messages from Remote Sphere Group.' },
    { property: 'og:title', content: 'Unsubscribe — Remote Sphere Group' },
    { property: 'og:description', content: 'Update your email subscription preferences.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex' },
  ] }),
  component: UnsubscribePage,
})

function UnsubscribePage() {
  const { token } = Route.useSearch()
  const [state, setState] = useState<'checking' | 'valid' | 'used' | 'invalid' | 'submitting' | 'done' | 'error'>('checking')
  const [msg, setMsg] = useState<string>('')

  useEffect(() => {
    if (!token) { setState('invalid'); return }
    fetch(`/email/unsubscribe?token=${encodeURIComponent(token)}`)
      .then(async (r) => {
        const j = await r.json().catch(() => ({}))
        if (j?.status === 'valid') setState('valid')
        else if (j?.status === 'used') setState('used')
        else { setState('invalid'); setMsg(j?.error || 'Invalid link') }
      })
      .catch(() => setState('invalid'))
  }, [token])

  const confirm = async () => {
    setState('submitting')
    try {
      const r = await fetch('/email/unsubscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) })
      if (!r.ok) throw new Error('Failed')
      setState('done')
    } catch (e: any) {
      setState('error'); setMsg(e?.message || 'Could not unsubscribe')
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <ShopHeader />
      <main className="flex-1 max-w-md w-full mx-auto px-6 py-16 text-center">
        <h1 className="text-3xl font-bold mb-4">Unsubscribe</h1>
        {state === 'checking' && <p className="text-muted-foreground">Checking your link…</p>}
        {state === 'valid' && (
          <>
            <p className="text-muted-foreground mb-6">Click below to stop receiving emails from us.</p>
            <button onClick={confirm} className="bg-primary text-primary-foreground px-6 py-3 rounded-xl font-bold hover:opacity-90">Confirm unsubscribe</button>
          </>
        )}
        {state === 'submitting' && <p className="text-muted-foreground">Processing…</p>}
        {state === 'done' && <p className="text-accent font-semibold">You've been unsubscribed. Sorry to see you go!</p>}
        {state === 'used' && <p className="text-muted-foreground">This address is already unsubscribed.</p>}
        {state === 'invalid' && <p className="text-destructive">{msg || 'This unsubscribe link is invalid or expired.'}</p>}
        {state === 'error' && <p className="text-destructive">{msg}</p>}
      </main>
      <ShopFooter />
    </div>
  )
}
