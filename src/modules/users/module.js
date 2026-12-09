import { UserRound } from 'lucide-react'
import { usersApi } from './api.js'

export const usersModule = {
  resource: 'users', title: 'Users & access', subtitle: 'Manage staff accounts and their access levels.', singular: 'user', icon: UserRound,
  columns: ['name', 'phone', 'email', 'role', 'linkedDoctor', 'lastActive', 'status'], fields: ['name', 'phone', 'email', 'password', 'roleId', 'doctorId', 'lastActive', 'statusId'],
  selects: { roleId: 'roles', doctorId: 'doctors', statusId: 'statuses' }, optionalFields: ['password', 'email', 'doctorId'], requiredOnCreate: ['password'], defaults: { lastActive: 'Just now' }, api: usersApi,
}