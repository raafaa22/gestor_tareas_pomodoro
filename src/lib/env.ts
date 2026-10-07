declare const __APP_BUILD__: string

const e = import.meta.env

/** Fecha de compilación de esta versión. */
export const appBuild = __APP_BUILD__

export const env = {
  firebase: {
    apiKey: e.VITE_FIREBASE_API_KEY as string | undefined,
    authDomain: e.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
    projectId: e.VITE_FIREBASE_PROJECT_ID as string | undefined,
    appId: e.VITE_FIREBASE_APP_ID as string | undefined,
  },
  googleClientId: (e.VITE_GOOGLE_CLIENT_ID as string | undefined) || '',
  allowedEmails: ((e.VITE_ALLOWED_EMAILS as string | undefined) || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  calendarHint: (e.VITE_CALENDAR_HINT as string | undefined) || '',
}

/** Sin configuración de Firebase la app funciona en modo local (solo este navegador). */
export const cloudEnabled = Boolean(env.firebase.apiKey && env.firebase.projectId)
