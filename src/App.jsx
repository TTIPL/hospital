import { useCallback, useEffect, useState } from 'react'
import AppSidebar from './components/AppSidebar.jsx'
import AppTopbar from './components/AppTopbar.jsx'
import AccountSecurityModal from './components/AccountSecurityModal.jsx'
import LoginPage from './components/LoginPage.jsx'
import RecordModulePage from './components/RecordModulePage.jsx'
import Toast from './components/Toast.jsx'
import DashboardPage from './modules/dashboard/DashboardPage.jsx'
import { moduleRegistry } from './modules/index.js'
import { get, post } from './services/apiClient.js'

const patientModules = ['doctors', 'appointments', 'consultations', 'reportRequests', 'queries']
const doctorModules = ['dashboard', 'appointments', 'consultations', 'prescriptions', 'reports']

function App() {
  const [active, setActive] = useState('dashboard')
  const [search, setSearch] = useState('')
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [apiError, setApiError] = useState(false)
  const [createRequest, setCreateRequest] = useState(0)
  const [currentUser, setCurrentUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [securityOpen, setSecurityOpen] = useState(false)

  useEffect(() => {
    let activeRequest = true
    const token = localStorage.getItem('hospital-auth-token')
    if (!token) {
      setAuthLoading(false)
      return () => { activeRequest = false }
    }
    get('/auth/me')
      .then((user) => {
        if (!activeRequest) return
        setCurrentUser(user)
        setActive(user.role === 'Patient' ? 'doctors' : user.role === 'Doctor' ? 'dashboard' : 'dashboard')
      })
      .catch(() => { if (activeRequest) setCurrentUser(null) })
      .finally(() => { if (activeRequest) setAuthLoading(false) })
    return () => { activeRequest = false }
  }, [])

  useEffect(() => {
    const unauthorized = () => setCurrentUser(null)
    window.addEventListener('hospital:unauthorized', unauthorized)
    return () => window.removeEventListener('hospital:unauthorized', unauthorized)
  }, [])

  const title = active === 'dashboard' ? 'Dashboard' : moduleRegistry[active].title
  const reportApiError = useCallback(() => setApiError(true), [])
  const selectModule = (resource) => {
    if (currentUser?.role === 'Patient' && !patientModules.includes(resource)) return
    if (currentUser?.role === 'Doctor' && !doctorModules.includes(resource)) return
    setActive(resource)
    setSearch('')
    setApiError(false)
    setMobileNavOpen(false)
  }
  const addAppointmentFromDashboard = () => {
    setActive('appointments')
    setSearch('')
    setApiError(false)
    setCreateRequest((request) => request + 1)
  }

  const signIn = (session) => {
    localStorage.setItem('hospital-auth-token', session.token)
    setCurrentUser(session.user)
    setActive(session.user.role === 'Patient' ? 'doctors' : 'dashboard')
    setApiError(false)
    setSearch('')
    setNotice('')
  }

  const signOut = async () => {
    try { await post('/auth/logout', {}) } catch {}
    localStorage.removeItem('hospital-auth-token')
    setCurrentUser(null)
    setActive('dashboard')
  }

  if (authLoading) return <div className="auth-loading">Loading secure workspace...</div>
  if (!currentUser) return <LoginPage onLogin={signIn} />

  return (
    <div className="app-shell">
      <AppSidebar active={active} mobileOpen={mobileNavOpen} user={currentUser} onLogout={signOut} onChangePassword={() => setSecurityOpen(true)} onNavigate={selectModule} onClose={() => setMobileNavOpen(false)} onNotice={setNotice} />
      <main className="main-area">
        <AppTopbar title={title} search={search} onSearch={setSearch} onNotice={setNotice} onSignOut={signOut} onOpenNavigation={() => setMobileNavOpen(true)} />
        <div className="page-content">
          {apiError && <div className="api-alert">Can’t reach the hospital API. Start the server with <code>npm run dev</code>.</div>}
          {active === 'dashboard' && currentUser.role !== 'Patient'
            ? <DashboardPage query={search.trim().toLowerCase()} userName={currentUser.name} userRole={currentUser.role} onAddAppointment={addAppointmentFromDashboard} onError={reportApiError} />
            : <RecordModulePage key={active} module={getScreenModule(active, currentUser.role)} search={search} onSearch={setSearch} onNotice={setNotice} onError={reportApiError} createRequest={createRequest} onCreateHandled={() => setCreateRequest(0)} />}
        </div>
      </main>
      <Toast message={notice} onDismiss={() => setNotice('')} />
      {securityOpen && <AccountSecurityModal onClose={() => setSecurityOpen(false)} onNotice={setNotice} />}
    </div>
  )
}

function getScreenModule(resource, role) {
  const module = moduleRegistry[resource]
  if (role === 'Doctor') {
    if (resource === 'appointments') {
      const { doctorId: _doctorId, ...selects } = module.selects
      return { ...module, fields: module.fields.filter((field) => field !== 'doctorId'), selects, readOnly: true }
    }
    if (resource === 'consultations' || resource === 'prescriptions') {
      const { doctorId: _doctorId, ...selects } = module.selects
      return { ...module, fields: module.fields.filter((field) => field !== 'doctorId'), selects, allowCreate: true }
    }
    if (resource === 'reports') return { ...module, readOnly: true }
  }
  if (resource === 'reportRequests') {
    const patientColumns = module.columns.filter((column) => !['patientAge', 'patientPhone', 'assignedRole'].includes(column))
    return {
      ...module,
      columns: role === 'Patient' ? patientColumns : module.columns,
      currentRole: role,
      allowCreate: role === 'Patient',
    }
  }
  if (role === 'Patient' && ['doctors', 'consultations'].includes(resource)) return { ...module, readOnly: true }
  if (role === 'Patient' && resource === 'appointments') {
    const { patientId: _patientId, ...selects } = module.selects
    return { ...module, fields: module.fields.filter((field) => field !== 'patientId'), selects, readOnly: true, allowCreate: true }
  }
  return module
}

export default App