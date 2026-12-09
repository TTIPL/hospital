import { changeUserPassword, loginUser, registerPatient } from '../services/authService.js'

export const authController = {
  async login(req, res, next) {
    try {
      const { phone, password } = req.body || {}
      if (!phone || !password) return res.status(400).json({ error: 'Mobile number and password are required' })
      const session = await loginUser(phone, password)
      if (!session) return res.status(401).json({ error: 'Mobile number or password is incorrect' })
      res.json(session)
    } catch (error) {
      next(error)
    }
  },

  async register(req, res, next) {
    try {
      res.status(201).json(await registerPatient(req.body || {}))
    } catch (error) {
      next(error)
    }
  },

  me(req, res) {
    res.json(req.user)
  },

  logout(_req, res) {
    res.status(204).end()
  },

  async changePassword(req, res, next) {
    try {
      await changeUserPassword(req.user.sub, req.body?.currentPassword, req.body?.newPassword)
      res.json({ ok: true })
    } catch (error) {
      next(error)
    }
  },
}