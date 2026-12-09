import { Router } from 'express'
import { modules } from '../config/modules.js'
import { createResourceController } from '../controllers/resourceController.js'
import { getDashboard } from '../controllers/dashboardController.js'
import { optionsController } from '../controllers/optionsController.js'
import { authController } from '../controllers/authController.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { reportRequestController } from '../controllers/reportRequestController.js'

const router = Router()

router.get('/health', (_req, res) => res.json({ ok: true }))
router.post('/auth/login', authController.login)
router.post('/auth/register', authController.register)
router.get('/options/genders', (req, res, next) => {
  req.params.type = 'genders'
  optionsController.list(req, res, next)
})
router.get('/auth/me', requireAuth, authController.me)
router.post('/auth/logout', requireAuth, authController.logout)
router.post('/auth/change-password', requireAuth, authController.changePassword)
router.use(requireAuth)
router.post('/reportRequests/:id/approve', reportRequestController.approve)
router.post('/reportRequests/:id/pdf', reportRequestController.uploadPdf)
router.get('/reportRequests/:id/pdf', reportRequestController.downloadPdf)
router.post('/reportRequests/:id/close', reportRequestController.close)
router.delete('/reportRequests/:id', reportRequestController.remove)
router.get('/dashboard', (req, res, next) => {
  if (req.user.role === 'Patient') return res.status(403).json({ error: 'Dashboard is not available to patient accounts' })
  getDashboard(req, res, next)
})
router.get('/options/:type', optionsController.list)
router.post('/options/:type', optionsController.create)

for (const resource of Object.keys(modules)) {
  const controller = createResourceController(resource)
  router.get(`/${resource}`, controller.list)
  router.post(`/${resource}`, controller.create)
  router.get(`/${resource}/:id`, controller.get)
  router.put(`/${resource}/:id`, controller.update)
  router.delete(`/${resource}/:id`, controller.remove)
}

export default router