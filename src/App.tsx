import { useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from '@/app/Layout'
import { AuthGate } from '@/features/auth/AuthGate'
import { PomodoroRunner } from '@/features/pomodoro/Pomodoro'
import CalendarPage from '@/features/calendar/CalendarPage'
import SchedulePage from '@/features/schedule/SchedulePage'
import SettingsPage from '@/features/settings/SettingsPage'
import SubjectsPage, { SubjectDetailPage } from '@/features/subjects/SubjectsPage'
import TodayPage from '@/features/today/TodayPage'
import { preloadGis } from '@/features/gcal/gcal'
import { startSync } from '@/lib/store'

function Synced() {
  useEffect(() => {
    preloadGis()
    return startSync()
  }, [])
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<TodayPage />} />
        <Route path="/asignaturas" element={<SubjectsPage />} />
        <Route path="/asignaturas/:id" element={<SubjectDetailPage />} />
        <Route path="/calendario" element={<CalendarPage />} />
        <Route path="/horario" element={<SchedulePage />} />
        <Route path="/ajustes" element={<SettingsPage />} />
        <Route path="*" element={<TodayPage />} />
      </Routes>
      <PomodoroRunner />
    </Layout>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthGate>
        <Synced />
      </AuthGate>
    </BrowserRouter>
  )
}
