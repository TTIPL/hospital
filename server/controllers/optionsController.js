import { resourceModel } from '../models/resourceModel.js'

export const optionsController = {
  async list(req, res, next) {
    try {
      if (req.user?.role === 'Patient') {
        const allowed = req.params.type === 'doctors'
          || req.params.type === 'departments'
          || (req.params.type === 'statuses' && req.query.resource === 'appointments')
        if (!allowed) return res.status(403).json({ error: 'This option list is not available to patient accounts' })
      }
      const options = await resourceModel.findOptions(req.params.type, req.query.resource)
      if (!options) return res.status(404).json({ error: 'Option list not found' })
      res.json(options)
    } catch (error) {
      next(error)
    }
  },

  async create(req, res, next) {
    try {
      const option = await resourceModel.createOption(req.params.type, req.body?.name)
      if (!option) return res.status(400).json({ error: 'Lookup type and name are required' })
      res.status(201).json(option)
    } catch (error) {
      next(error)
    }
  },
}