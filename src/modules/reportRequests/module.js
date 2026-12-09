import { FileBarChart } from 'lucide-react'
import { reportRequestsApi } from './api.js'

export const reportRequestsModule = {
  resource: 'reportRequests', title: 'Report requests', subtitle: 'Request copies of your medical reports.', singular: 'report request', icon: FileBarChart,
  columns: ['patient', 'patientAge', 'patientPhone', 'reportType', 'dateFrom', 'dateTo', 'notes', 'assignedRole', 'status', 'pdfFileName'],
  fields: ['reportType', 'dateFrom', 'dateTo', 'notes'],
  staticOptions: { reportType: ['CT', 'MRI', 'X-ray', 'Blood report', 'Billing'] },
  optionalFields: ['dateFrom', 'dateTo', 'notes'], readOnly: true, allowCreate: true, api: reportRequestsApi,
}