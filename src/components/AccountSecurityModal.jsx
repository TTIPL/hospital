import { useState } from 'react'
import { KeyRound, X } from 'lucide-react'
import { post } from '../services/apiClient.js'

export default function AccountSecurityModal({ onClose, onNotice }) {
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    setSaving(true)
    const form = Object.fromEntries(new FormData(event.currentTarget).entries())
    if (form.newPassword !== form.confirmPassword) {
      setError('New password and confirmation do not match')
      setSaving(false)
      return
    }
    try {
      await post('/auth/change-password', { currentPassword: form.currentPassword, newPassword: form.newPassword })
      onNotice('Password updated')
      onClose()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSaving(false)
    }
  }

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <form className="modal account-modal" onSubmit={submit}>
      <div className="modal-heading"><div><span className="eyebrow">ACCOUNT SECURITY</span><h2>Change password</h2></div><button className="icon-button" type="button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></div>
      <label className="account-password-field"><span>Current password</span><input name="currentPassword" type="password" autoComplete="current-password" required /></label>
      <label className="account-password-field"><span>New password</span><input name="newPassword" type="password" autoComplete="new-password" minLength="8" required /></label>
      <label className="account-password-field"><span>Confirm new password</span><input name="confirmPassword" type="password" autoComplete="new-password" minLength="8" required /></label>
      {error && <div className="login-error" role="alert">{error}</div>}
      <div className="modal-footer"><button className="button button-secondary" type="button" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={saving}><KeyRound size={15} /> {saving ? 'Updating...' : 'Update password'}</button></div>
    </form>
  </div>
}