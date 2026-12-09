import { Settings } from 'lucide-react'
import { settingsApi } from './api.js'

export const settingsModule = {
  resource: 'settings', title: 'Settings', subtitle: 'Configure hospital details and workspace preferences.', singular: 'setting', icon: Settings,
  columns: ['name', 'detail', 'status'], fields: ['name', 'detail', 'statusId'],
  helpBlock: {
    title: 'Need help with settings?',
    description: 'Contact our support team for help configuring your hospital workspace.',
    actionLabel: 'Contact support',
  },
  selects: { statusId: 'statuses' }, api: settingsApi,
}