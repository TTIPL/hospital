export default function StatusBadge({ status = '' }) {
  const className = status.toLowerCase().replaceAll(' ', '-')
  return <span className={`status-badge status-${className}`}><i />{status}</span>
}