import { verifyToken } from '../services/authService.js'

export function requireAuth(req, res, next) {
  const authorization = req.get('authorization') || ''
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  const user = verifyToken(token)
  if (!user) return res.status(401).json({ error: 'Please sign in to continue' })
  req.user = user
  next()
}