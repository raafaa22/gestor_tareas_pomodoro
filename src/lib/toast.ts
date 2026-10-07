import { create } from 'zustand'

export type ToastKind = 'info' | 'success' | 'error'
export interface Toast {
  id: number
  kind: ToastKind
  text: string
  action?: { label: string; run: () => void }
}

interface ToastState {
  toasts: Toast[]
  push: (t: Omit<Toast, 'id'>) => void
  dismiss: (id: number) => void
}

let seq = 1

export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  push: (t) => {
    const id = seq++
    set({ toasts: [...get().toasts, { ...t, id }] })
    setTimeout(() => get().dismiss(id), t.kind === 'error' ? 7000 : t.action ? 6000 : 3500)
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}))

export const toast = {
  info: (text: string, action?: Toast['action']) => useToasts.getState().push({ kind: 'info', text, action }),
  success: (text: string, action?: Toast['action']) => useToasts.getState().push({ kind: 'success', text, action }),
  error: (text: string) => useToasts.getState().push({ kind: 'error', text }),
}
