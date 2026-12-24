import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { getCurrentUser, signOut } from '@/server/auth.functions'
import { endMfaSession } from '@/server/mfa.functions'

interface IdentityContextValue {
  user: Awaited<ReturnType<typeof getCurrentUser>>
  ready: boolean
  refresh: () => Promise<void>
  logout: () => Promise<void>
}

const IdentityContext = createContext<IdentityContextValue | null>(null)

export function IdentityProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Awaited<ReturnType<typeof getCurrentUser>>>(null)
  const [ready, setReady] = useState(false)

  const refresh = useCallback(async () => {
    try {
      setUser(await getCurrentUser())
    } catch (error) {
      console.error('Unable to restore the member session:', error)
      setUser(null)
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => { void refresh() }, [refresh])

  const logout = async () => {
    await endMfaSession()
    await signOut()
    setUser(null)
  }

  return <IdentityContext.Provider value={{ user, ready, refresh, logout }}>{children}</IdentityContext.Provider>
}

export function useIdentity() {
  const ctx = useContext(IdentityContext)
  if (!ctx) throw new Error('useIdentity must be used within an IdentityProvider')
  return ctx
}
