import {
  CalendarDays, ChevronDown, ChevronRight, ClipboardList, CreditCard, FileQuestion, KeyRound,
  FileBarChart, HeartPulse, LayoutDashboard, LogOut, Settings,
  ShieldCheck, Stethoscope, UserRound, Users,
} from 'lucide-react'

export const mainNavigation = [
  { label: 'Dashboard', resource: 'dashboard', icon: LayoutDashboard },
  { label: 'Patients', resource: 'patients', icon: Users },
  { label: 'Doctors', resource: 'doctors', icon: Stethoscope },
  { label: 'Appointments', resource: 'appointments', icon: CalendarDays },
  // { label: 'Consultations', resource: 'consultations', icon: HeartPulse },
  // { label: 'Prescriptions', resource: 'prescriptions', icon: ClipboardList },
  // { label: 'Billing', resource: 'billing', icon: CreditCard },
  // { label: 'Reports', resource: 'reports', icon: FileBarChart },
  // { label: 'Report requests', resource: 'reportRequests', icon: FileQuestion },
]

export const managementNavigation = [
  { label: 'Users', resource: 'users', icon: UserRound },
  { label: 'Settings', resource: 'settings', icon: Settings },
]

const patientNavigation = [
  { label: 'Doctors', resource: 'doctors', icon: Stethoscope },
  { label: 'Book appointment', resource: 'appointments', icon: CalendarDays },
  // { label: 'Consultations', resource: 'consultations', icon: HeartPulse },
  // { label: 'Report requests', resource: 'reportRequests', icon: FileBarChart },
  { label: 'My queries', resource: 'queries', icon: FileQuestion },
]

const doctorNavigation = [
  { label: 'Dashboard', resource: 'dashboard', icon: LayoutDashboard },
  { label: 'Appointments', resource: 'appointments', icon: CalendarDays },
  // { label: 'Consultations', resource: 'consultations', icon: HeartPulse },
  // { label: 'Prescriptions', resource: 'prescriptions', icon: ClipboardList },
  // { label: 'Reports', resource: 'reports', icon: FileBarChart },
]

export default function AppSidebar({ active, mobileOpen, user, onLogout, onChangePassword, onNavigate, onClose, onNotice }) {
  const select = (resource) => {
    onNavigate(resource)
    onClose()
  }

  return (
    <>
      {mobileOpen && <button className="mobile-scrim" aria-label="Close navigation" onClick={onClose} />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <button className="brand" onClick={() => select('dashboard')} aria-label="KC Hospital dashboard">
          <img className="brand-logo" src="/kc-hospital-logo.svg" alt="Heal With Care" />
          <span className="brand-name">KC Hospital<span>.</span></span>
        </button>
        <div className="workspace-switcher">
          <div className="workspace-avatar">W</div>
          <div className="workspace-copy"><strong>KC Hospital</strong><span>Admin workspace</span></div>
          <ChevronDown size={16} />
        </div>
        <nav className="side-nav" aria-label="Main navigation">
          <span className="nav-caption">{user?.role === 'Patient' ? 'PATIENT PORTAL' : user?.role === 'Doctor' ? 'DOCTOR WORKSPACE' : 'WORKSPACE'}</span>
          {(user?.role === 'Patient' ? patientNavigation : user?.role === 'Doctor' ? doctorNavigation : mainNavigation).map((item) => <NavItem key={item.resource} item={item} active={active === item.resource} onClick={() => select(item.resource)} />)}
          {!['Patient', 'Doctor'].includes(user?.role) && <>
            <span className="nav-caption management-caption">MANAGEMENT</span>
            {managementNavigation.map((item) => <NavItem key={item.resource} item={item} active={active === item.resource} onClick={() => select(item.resource)} />)}
          </>}
        </nav>
        <div className="sidebar-bottom">
          <div className="support-panel">
            <div className="support-icon"><ShieldCheck size={17} /></div>
            <strong>Need a hand?</strong>
            <span>Our support team is<br />here for you.</span>
            <button onClick={() => onNotice('Support request noted. We’ll be in touch.')}>Contact support <ChevronRight size={14} /></button>
          </div>
          <div className="profile-row">
            <span className="avatar avatar-morgan">{(user?.name || 'U').split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span>
            <span className="profile-copy"><strong>{user?.name}</strong><small>{user?.role}</small></span>
            <button className="logout-button" onClick={onChangePassword} aria-label="Change password" title="Change password"><KeyRound size={16} /></button>
            <button className="logout-button" onClick={onLogout} aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
          </div>
        </div>
      </aside>
    </>
  )
}

function NavItem({ item, active, onClick }) {
  const Icon = item.icon
  return <button className={`nav-item ${active ? 'nav-item-active' : ''}`} onClick={onClick}><Icon size={18} strokeWidth={active ? 2.2 : 1.8} /><span>{item.label}</span></button>
}