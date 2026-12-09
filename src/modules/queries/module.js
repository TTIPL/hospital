import { MessageCircleQuestion } from 'lucide-react'
import { queriesApi } from './api.js'

export const queriesModule = {
  resource: 'queries', title: 'My queries', subtitle: 'Raise a question for the hospital team.', singular: 'query', icon: MessageCircleQuestion,
  columns: ['subject', 'message', 'response', 'created', 'status'],
  fields: ['subject', 'message'], optionalFields: ['response', 'created'], readOnly: true, allowCreate: true, defaults: {}, api: queriesApi,
}