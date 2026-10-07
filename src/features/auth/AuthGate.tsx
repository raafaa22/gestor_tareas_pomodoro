import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from 'firebase/auth'
import { Loader2, LogOut } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui'
import { cloudEnabled, env } from '@/lib/env'
import { getFirebaseAuth } from '@/lib/firebase'
import { create } from 'zustand'

export const useAuth = create<{ user: User | null }>(() => ({ user: null }))

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

export async function login() {
  const auth = getFirebaseAuth()
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account', ...(env.calendarHint ? { login_hint: env.calendarHint } : {}) })
  if (isStandalone()) return signInWithRedirect(auth, provider)
  try {
    await signInWithPopup(auth, provider)
  } catch (e) {
    const code = (e as { code?: string }).code
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider)
    } else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
      throw e
    }
  }
}

export function logout() {
  return cloudEnabled ? signOut(getFirebaseAuth()) : Promise.resolve()
}

function Logo() {
  return <img src="/favicon.svg" alt="" className="size-14 rounded-2xl shadow-pop" />
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<'loading' | 'out' | 'forbidden' | 'in'>(cloudEnabled ? 'loading' : 'in')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!cloudEnabled) return
    return onAuthStateChanged(getFirebaseAuth(), (u) => {
      useAuth.setState({ user: u })
      if (!u) return setState('out')
      const ok = env.allowedEmails.length === 0 || env.allowedEmails.includes((u.email || '').toLowerCase())
      setState(ok ? 'in' : 'forbidden')
    })
  }, [])

  if (state === 'in') return <>{children}</>

  return (
    <div className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-50 via-bg to-bg p-6 dark:from-brand-900/30">
      <div className="w-full max-w-sm rounded-3xl border border-line bg-surface p-8 text-center shadow-pop">
        <div className="mb-5 flex justify-center">
          <Logo />
        </div>
        {state === 'loading' ? (
          <Loader2 className="mx-auto size-6 animate-spin text-brand-600" />
        ) : state === 'forbidden' ? (
          <>
            <h1 className="text-lg font-semibold">Cuenta sin acceso</h1>
            <p className="mt-2 text-sm text-muted">
              {useAuth.getState().user?.email} no está autorizada para esta app.
            </p>
            <Button variant="secondary" className="mt-6 w-full" onClick={() => logout()}>
              <LogOut className="size-4" /> Usar otra cuenta
            </Button>
          </>
        ) : (
          <>
            <h1 className="text-xl font-bold tracking-tight">Máster · Tareas</h1>
            <p className="mt-2 text-sm text-muted">
              Inicia sesión una vez en este dispositivo para sincronizar tus datos.
            </p>
            <Button
              className="mt-6 w-full"
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                setError('')
                try {
                  await login()
                } catch (e) {
                  setError((e as Error).message)
                } finally {
                  setBusy(false)
                }
              }}
            >
              {busy ? <Loader2 className="size-4 animate-spin" /> : <GoogleIcon />}
              Continuar con Google
            </Button>
            {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
          </>
        )}
      </div>
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#fff" d="M21.6 12.23c0-.7-.06-1.37-.18-2.02H12v3.83h5.39a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.9-1.75 2.97-4.32 2.97-7.33Z" />
      <path fill="#fff" fillOpacity=".85" d="M12 22c2.7 0 4.96-.9 6.62-2.43l-3.24-2.5c-.9.6-2.04.95-3.38.95-2.6 0-4.8-1.75-5.59-4.11H3.07v2.58A10 10 0 0 0 12 22Z" />
      <path fill="#fff" fillOpacity=".7" d="M6.41 13.91a6 6 0 0 1 0-3.82V7.51H3.07a10 10 0 0 0 0 8.98l3.34-2.58Z" />
      <path fill="#fff" fillOpacity=".85" d="M12 5.98c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.93 5.51l3.34 2.58C7.2 7.73 9.4 5.98 12 5.98Z" />
    </svg>
  )
}
