import { FileBarChart } from 'lucide-react'
import { reportsApi } from './api.js'

export const reportsModule = {
  resource: 'reports', title: 'Reports', subtitle: 'Operational and financial reports for your hospital.', singular: 'report', icon: FileBarChart,
  columns: ['name', 'category', 'updated', 'format', 'status'], fields: ['name', 'categoryId', 'updated', 'formatId', 'statusId'],
  selects: { categoryId: 'reportCategories', formatId: 'reportFormats', statusId: 'statuses' }, defaults: { updated: 'Just now' }, api: reportsApi,
}