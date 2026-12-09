import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, LockKeyhole, Phone, UserRound } from 'lucide-react'
import { get, post } from '../services/apiClient.js'

function isValidMobileNumber(value) {
  const normalized = String(value || '').trim().replace(/[()\s.-]/g, '')
  return /^\+?[1-9]\d{7,14}$/.test(normalized)
}

export default function LoginPage({ onLogin }) {
  const [mode, setMode] = useState('login')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [genders, setGenders] = useState([])

  useEffect(() => {
    if (mode !== 'register') return
    get('/options/genders').then(setGenders).catch(() => setGenders([]))
  }, [mode])

  const submit = async (event) => {
    event.preventDefault()
    setError('')
    const form = new FormData(event.currentTarget)
    if (!isValidMobileNumber(form.get('phone'))) {
      setError('Enter a valid mobile number with country code (8 to 15 digits).')
      return
    }
    setSubmitting(true)
    try {
      const session = await post(mode === 'register' ? '/auth/register' : '/auth/login', Object.fromEntries(form.entries()))
      onLogin(session)
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign in')
    } finally {
      setSubmitting(false)
    }
  }

  return <main className="login-screen">
    <section className="login-panel">
      <div className="login-brand"><img className="login-logo" src="/kc-hospital-logo.svg" alt="Heal With Care" /><span className="brand-name">KC Hospital<span>.</span></span></div>
      <div className="login-heading"><span className="eyebrow">{mode === 'register' ? 'PATIENT PORTAL' : 'HOSPITAL WORKSPACE'}</span><h1>{mode === 'register' ? 'Create your account' : 'Welcome back'}</h1><p>{mode === 'register' ? 'Register to book appointments and access your care.' : 'Sign in to continue to your hospital workspace.'}</p></div>
      <form className="login-form" onSubmit={submit}>
        {mode === 'register' && <>
          <label><span>Full name</span><div className="login-input"><UserRound size={17} /><input name="name" autoComplete="name" placeholder="Your full name" required /></div></label>
          <div className="registration-row">
            <label><span>Age</span><input className="registration-input" name="age" type="number" min="0" max="125" required /></label>
            <label><span>Gender</span><select className="registration-input" name="genderId" required defaultValue=""><option value="">Select</option>{genders.map((gender) => <option key={gender.id} value={gender.id}>{gender.name}</option>)}</select></label>
          </div>
          <label><span>Address</span><input className="registration-input" name="address" autoComplete="street-address" placeholder="Home address" /></label>
        </>}
        <label><span>Mobile number</span><div className="login-input"><Phone size={17} /><input name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98765 43210" required /></div></label>
        <label><span>Password</span><div className="login-input"><LockKeyhole size={17} /><input name="password" type="password" minLength={mode === 'register' ? 8 : undefined} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'} required /></div></label>
        {error && <div className="login-error" role="alert">{error}</div>}
        <button className="button button-primary login-submit" disabled={submitting}>{submitting ? 'Please wait...' : mode === 'register' ? 'Create account' : 'Sign in'} {!submitting && <ArrowRight size={16} />}</button>
      </form>
      <button className="auth-switch" onClick={() => { setError(''); setMode(mode === 'register' ? 'login' : 'register') }}>{mode === 'register' ? <><ArrowLeft size={14} /> Back to sign in</> : 'New patient? Create an account'}</button>
      <p className="login-footnote">{mode === 'register' ? 'Your account is private to your patient record.' : 'Access is limited to authorized users.'}</p>
    </section>
  </main>
}