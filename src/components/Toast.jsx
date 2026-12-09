import { Check, X } from 'lucide-react'

export default function Toast({ message, onDismiss }) {
  if (!message) return null
  return <div className="toast"><span className="toast-check"><Check size={15} /></span>{message}<button onClick={onDismiss} aria-label="Dismiss"><X size={15} /></button></div>
}