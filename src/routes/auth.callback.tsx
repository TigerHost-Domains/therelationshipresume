import { useEffect, useRef, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { SiteFooter, SiteHeader } from '@/components/SiteHeader'
import { useIdentity } from '@/lib/identity-context'
import { OAUTH_REDIRECT_KEY } from '@/lib/oauth'
import { completeSocialLogin, getNextStepAfterSignIn } from '@/server/auth.functions'

export const Route = createFileRoute('/auth/callback')({
  head: () => ({ meta: [{ title: 'Finishing Sign-In · The Relationship Resume' }, { name: 'robots', content: 'noindex' }] }),
  component: OAuthCallbackPage,
})

function OAuthCallbackPage() {
  const { refresh } = useIdentity()
  const [error, setError] = useState('')
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true

    const code = new URLSearchParams(window.location.hash.slice(1)).get('code')
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`)
    if (!code) {
      setError('This sign-in link is missing or expired. Please start again.')
      return
    }

    void (async () => {
      try {
        await completeSocialLogin({ data: { code } })
        await refresh()

        const stored = window.sessionStorage.getItem(OAUTH_REDIRECT_KEY)
        window.sessionStorage.removeItem(OAUTH_REDIRECT_KEY)
        const redirect = stored && /^\/(?!\/)/.test(stored) ? stored : '/'
        const next = await getNextStepAfterSignIn({ data: { redirect } })
        window.location.replace(next ?? '/login')
      } catch (callbackError) {
        console.error('Relationship Resume OAuth handoff failed:', callbackError)
        setError(callbackError instanceof Error ? callbackError.message : 'Social sign-in could not be completed.')
      }
    })()
  }, [refresh])

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-md px-6 py-16">
        <p className="label text-rose">Members Only</p>
        <h1 className="mt-3 font-display text-4xl font-medium tracking-tight">Finishing Sign-In</h1>
        <div className="sheet mt-8 rounded-lg p-6">
          {error ? (
            <>
              <p role="alert" className="text-sm text-rose">{error}</p>
              <Link to="/login" className="btn-primary mt-5">Return to Sign-In</Link>
            </>
          ) : (
            <p className="text-sm text-ink-soft">Please wait while we finish signing you in.</p>
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
