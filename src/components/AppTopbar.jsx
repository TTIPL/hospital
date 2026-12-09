import { Bell, CalendarDays, ChevronRight, LogOut, Menu, Search } from 'lucide-react'

export default function AppTopbar({ title, search, onSearch, onNotice, onSignOut, onOpenNavigation }) {
  const today = new Date()
  const dateLabel = today.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const fullDateLabel = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="mobile-menu icon-button" onClick={onOpenNavigation} aria-label="Open navigation"><Menu size={20} /></button>
        <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{title}</strong></div>
      </div>
      <div className="topbar-actions">
        <label className="global-search"><Search size={17} /><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder="Search anything..." /><kbd>⌘ K</kbd></label>
        <span className="topbar-divider" />
        <button className="icon-button notification-button" aria-label="Notifications" onClick={() => onNotice('You’re all caught up.')}><Bell size={19} /><i /></button>
        <button className="topbar-date" onClick={() => onNotice(`Today is ${fullDateLabel}.`)}><CalendarDays size={16} /><span>{dateLabel}</span></button>
        <button className="topbar-signout" onClick={onSignOut}><LogOut size={15} /><span>Sign out</span></button>
      </div>
    </header>
  )
}