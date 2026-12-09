import { appointmentsModule } from './appointments/module.js'
import { billingModule } from './billing/module.js'
import { consultationsModule } from './consultations/module.js'
import { doctorsModule } from './doctors/module.js'
import { patientsModule } from './patients/module.js'
import { prescriptionsModule } from './prescriptions/module.js'
import { queriesModule } from './queries/module.js'
import { reportsModule } from './reports/module.js'
import { reportRequestsModule } from './reportRequests/module.js'
import { settingsModule } from './settings/module.js'
import { usersModule } from './users/module.js'

export const moduleRegistry = {
  patients: patientsModule,
  doctors: doctorsModule,
  appointments: appointmentsModule,
  consultations: consultationsModule,
  prescriptions: prescriptionsModule,
  billing: billingModule,
  reports: reportsModule,
  reportRequests: reportRequestsModule,
  queries: queriesModule,
  users: usersModule,
  settings: settingsModule,
}