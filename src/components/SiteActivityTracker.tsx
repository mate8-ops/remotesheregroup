import { useEffect } from 'react'
import { useRouterState } from '@tanstack/react-router'

const sendBeaconEvent = (type: 'page_view' | 'site_exit') => {
  const body = new Blob([JSON.stringify({ type })], { type: 'application/json' })
  if (!navigator.sendBeacon('/api/public/site-activity', body)) {
    void fetch('/api/public/site-activity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type }),
      keepalive: true,
    }).catch(() => undefined)
  }
}

export function SiteActivityTracker() {
  const pathname = useRouterState({ select: (state) => state.location.pathname })
  const isInternalPage = pathname.startsWith('/uradmin') || pathname.startsWith('/api/')

  useEffect(() => {
    if (isInternalPage || navigator.doNotTrack === '1') return
    void fetch('/api/public/site-activity', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'page_view' }),
      keepalive: true,
    }).catch(() => undefined)
  }, [isInternalPage, pathname])

  useEffect(() => {
    if (isInternalPage || navigator.doNotTrack === '1') return
    let exitSent = false
    const onPageHide = () => {
      if (exitSent) return
      exitSent = true
      sendBeaconEvent('site_exit')
    }
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) exitSent = false
    }
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [isInternalPage])

  return null
}