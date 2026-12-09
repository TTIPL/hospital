import { CreditCard } from 'lucide-react'
import { billingApi } from './api.js'

export const billingModule = {
  resource: 'billing', title: 'Billing & invoices', subtitle: 'Keep an eye on payments and outstanding balances.', singular: 'invoice', icon: CreditCard,
  columns: ['patient', 'service', 'date', 'amount', 'status'], fields: ['patientId', 'service', 'date', 'amount', 'statusId'],
  selects: { patientId: 'patients', statusId: 'statuses' }, api: billingApi,
}