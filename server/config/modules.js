const text = (type = 'VARCHAR(190)', required = false) => ({ type, required })
const date = () => ({ type: 'DATE', kind: 'date' })
const integer = () => ({ type: 'SMALLINT UNSIGNED', kind: 'integer' })
const amount = () => ({ type: 'DECIMAL(12, 2)', kind: 'decimal' })
const reference = (table, displayField, options, { resource, required = false, sourceField = displayField } = {}) => ({
  type: 'BIGINT UNSIGNED',
  required,
  relation: { table, displayField, options, resource, sourceField },
})

export const lookupTables = {
  statuses: 'statuses',
  departments: 'departments',
  specialties: 'specialties',
  genders: 'genders',
  roles: 'roles',
  reportCategories: 'report_categories',
  reportFormats: 'report_formats',
}

export const modules = {
  patients: {
    statusOptions: ['Active', 'Follow-up', 'Discharged'],
    table: 'patients', prefix: 'PT', fields: {
      name: text('VARCHAR(160)', true), email: text('VARCHAR(190)'), phone: text('VARCHAR(50)'), age: integer(),
      genderId: reference(lookupTables.genders, 'gender', 'genders', { required: true }), address: text('TEXT'),
      lastVisit: date(), statusId: reference(lookupTables.statuses, 'status', 'statuses', { required: true }),
    },
  },
  doctors: {
    statusOptions: ['Available', 'In consultation', 'Off duty'],
    table: 'doctors', prefix: 'DR', fields: {
      name: text('VARCHAR(160)', true), specialtyId: reference(lookupTables.specialties, 'specialty', 'specialties', { required: true }),
      departmentId: reference(lookupTables.departments, 'department', 'departments', { required: true, sourceField: 'specialty' }),
      email: text('VARCHAR(190)'), phone: text('VARCHAR(50)'), schedule: text('VARCHAR(255)'),
      statusId: reference(lookupTables.statuses, 'status', 'statuses', { required: true }),
    },
  },
  appointments: {
    statusOptions: ['Confirmed', 'Checked in', 'Waiting', 'Completed', 'Cancelled'],
    table: 'appointments', prefix: 'AP', fields: {
      patientId: reference('patients', 'patient', 'patients', { resource: 'patients', required: true }),
      doctorId: reference('doctors', 'doctor', 'doctors', { resource: 'doctors', required: true }),
      departmentId: reference(lookupTables.departments, 'department', 'departments', { required: true }),
      date: date(), time: text('VARCHAR(40)'), serialNumber: { type: 'INT UNSIGNED', kind: 'integer' },
      statusId: reference(lookupTables.statuses, 'status', 'statuses', { required: true }),
    },
  },
  consultations: {
    statusOptions: ['Scheduled', 'In progress', 'Completed', 'Cancelled'],
    table: 'consultations', prefix: 'CS', fields: {
      patientId: reference('patients', 'patient', 'patients', { resource: 'patients', required: true }),
      doctorId: reference('doctors', 'doctor', 'doctors', { resource: 'doctors', required: true }),
      departmentId: reference(lookupTables.departments, 'department', 'departments', { required: true }),
      date: date(), notes: text('TEXT'),
      statusId: reference(lookupTables.statuses, 'status', 'statuses', { required: true }),
    },
  },
  prescriptions: {
    statusOptions: ['Active', 'Completed', 'Discontinued'],
    table: 'prescriptions', prefix: 'RX', fields: {
      patientId: reference('patients', 'patient', 'patients', { resource: 'patients', required: true }),
      doctorId: reference('doctors', 'doctor', 'doctors', { resource: 'doctors', required: true }),
      medication: text('VARCHAR(220)', true), issued: date(), refill: text('VARCHAR(120)'),
      statusId: reference(lookupTables.statuses, 'status', 'statuses', { required: true }),
    },
  },
  billing: {
    statusOptions: ['Pending', 'Paid', 'Overdue', 'Cancelled'],
    table: 'billing', prefix: 'INV', fields: {
      patientId: reference('patients', 'patient', 'patients', { resource: 'patients', required: true }),
      service: text('VARCHAR(220)', true), date: date(), amount: amount(),
      statusId: reference(lookupTables.statuses, 'status', 'statuses', { required: true }),
    },
  },
  reports: {
    statusOptions: ['Ready', 'Generating', 'Failed'],
    table: 'reports', prefix: 'RP', fields: {
      name: text('VARCHAR(190)', true), categoryId: reference(lookupTables.reportCategories, 'category', 'reportCategories'),
      updated: text('VARCHAR(80)'), formatId: reference(lookupTables.reportFormats, 'format', 'reportFormats'),
      statusId: reference(lookupTables.statuses, 'status', 'statuses', { required: true }),
    },
  },
  users: {
    statusOptions: ['Active', 'Inactive'],
    table: 'users', prefix: 'US', fields: {
      name: text('VARCHAR(160)', true), phone: text('VARCHAR(16)', true), email: text('VARCHAR(190)'), roleId: reference(lookupTables.roles, 'role', 'roles', { required: true }),
      lastActive: text('VARCHAR(80)'), statusId: reference(lookupTables.statuses, 'status', 'statuses', { required: true }),
      patientId: reference('patients', 'patient', 'patients', { resource: 'patients' }),
      doctorId: reference('doctors', 'linkedDoctor', 'doctors', { resource: 'doctors' }),
    },
  },
  settings: {
    statusOptions: ['Configured', 'Review', 'Enabled', 'Disabled'],
    table: 'settings', prefix: 'ST', fields: {
      name: text('VARCHAR(160)', true), detail: text('TEXT'),
      statusId: reference(lookupTables.statuses, 'status', 'statuses', { required: true }),
    },
  },
  reportRequests: {
    statusOptions: ['Requested', 'Approved', 'In progress', 'Ready', 'Declined', 'Closed'],
    table: 'report_requests', prefix: 'RR', fields: {
      patientId: reference('patients', 'patient', 'patients', { resource: 'patients', required: true }),
      reportType: text('VARCHAR(40)', true), dateFrom: date(), dateTo: date(), notes: text('TEXT'),
      assignedRoleId: reference(lookupTables.roles, 'assignedRole', 'roles', { required: true }),
      pdfFileName: text('VARCHAR(255)'),
      statusId: reference(lookupTables.statuses, 'status', 'statuses', { required: true }),
    },
  },
  queries: {
    statusOptions: ['Open', 'In progress', 'Resolved', 'Closed'],
    table: 'queries', prefix: 'QY', fields: {
      patientId: reference('patients', 'patient', 'patients', { resource: 'patients', required: true }),
      subject: text('VARCHAR(180)', true), message: text('TEXT', true), response: text('TEXT'),
      created: text('VARCHAR(80)'), statusId: reference(lookupTables.statuses, 'status', 'statuses', { required: true }),
    },
  },
}

export function columnName(field, definition) {
  return definition.column || field.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
}