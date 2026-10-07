export async function ensureNotificationPermission(): Promise<void> {
  if (!('Notification' in window) || Notification.permission !== 'default') return
  try {
    await Notification.requestPermission()
  } catch {
    /* Safari antiguo */
  }
}

export async function notify(title: string, body: string) {
  chime()
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg) await reg.showNotification(title, { body, icon: '/pwa-192.png', badge: '/pwa-192.png', tag: 'pomodoro' })
    else new Notification(title, { body, icon: '/pwa-192.png' })
  } catch {
    /* sin soporte */
  }
}

let ctx: AudioContext | null = null
export function chime() {
  try {
    ctx ??= new AudioContext()
    const now = ctx.currentTime
    ;[880, 1174.66, 1567.98].forEach((f, i) => {
      const o = ctx!.createOscillator()
      const g = ctx!.createGain()
      o.type = 'sine'
      o.frequency.value = f
      const t = now + i * 0.18
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6)
      o.connect(g).connect(ctx!.destination)
      o.start(t)
      o.stop(t + 0.65)
    })
  } catch {
    /* sin audio */
  }
}
