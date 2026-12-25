import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Download, FilePlus2, Pencil, Plus, Search, X } from 'lucide-react'
import StatusBadge from './StatusBadge.jsx'
import { get } from '../services/apiClient.js'
import { reportRequestsApi } from '../modules/reportRequests/api.js'
import { appointmentSlots, formatAppointmentSlot, formatAppointmentTicket, formatSchedule, parseSchedule, slotsForDate } from '../modules/doctors/slots.js'

const fieldLabels = {
  name: 'Full name', email: 'Email address', phone: 'Mobile number', age: 'Age', gender: 'Gender', address: 'Address',
  patient: 'Patient', patientId: 'Patient', patientPhone: 'Patient phone number', doctor: 'Doctor', doctorId: 'Doctor', department: 'Department', departmentId: 'Department', date: 'Date', time: 'Time',
  genderId: 'Gender', statusId: 'Status', specialtyId: 'Specialty', roleId: 'Role', categoryId: 'Category', formatId: 'Format',
  specialty: 'Specialty', schedule: 'Schedule', notes: 'Notes', medication: 'Medication',
  issued: 'Issued on', refill: 'Refill', service: 'Service', amount: 'Amount', category: 'Category',
  format: 'Format', role: 'Role', detail: 'Details', password: 'New password', reportType: 'Report type', dateFrom: 'From date', dateTo: 'To date', patientAge: 'Patient age', assignedRole: 'Assigned team', pdfFileName: 'PDF', subject: 'Subject', message: 'Message', response: 'Response', created: 'Created', serialNumber: 'Serial no.',
}

const prettyLabel = (key) => ({ lastVisit: 'Last visit', lastActive: 'Last active', updated: 'Last updated', serialNumber: 'Slot ticket' }[key] || key.replace(/([A-Z])/g, ' $1').replace(/^./, (letter) => letter.toUpperCase()))
const dateFields = new Set(['date', 'issued', 'lastVisit', 'dateFrom', 'dateTo'])

function displayValue(field, value) {
  if (value === null || value === undefined || value === '') return '—'
  if (field === 'schedule') return formatSchedule(value) || '—'
  if (field === 'time') return formatAppointmentSlot(value)
  if (dateFields.has(field) && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  }
  return value
}

export default function RecordModulePage({ module, search, onSearch, onNotice, onError, createRequest, onCreateHandled }) {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState(null)
  const [appointmentPhoneFilter, setAppointmentPhoneFilter] = useState('')
  const [appointmentDoctorFilter, setAppointmentDoctorFilter] = useState('')
  const [appointmentDateFilter, setAppointmentDateFilter] = useState(() => {
    const today = new Date()
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  })
  const Icon = module.icon
  const query = search.trim().toLowerCase()

  useEffect(() => {
    let active = true
    setLoading(true)
    module.api.list()
      .then((data) => { if (active) setRecords(data) })
      .catch(() => { if (active) onError() })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [module, onError])

  useEffect(() => {
    if (createRequest > 0) {
      setModalOpen(true)
      onCreateHandled()
    }
  }, [createRequest, onCreateHandled])

  const appointmentDoctors = useMemo(() => {
    if (module.resource !== 'appointments') return []
    const doctors = new Map()
    for (const record of records) {
      if (record.doctorId && record.doctor) doctors.set(String(record.doctorId), record.doctor)
    }
    return [...doctors].map(([id, name]) => ({ id, name })).sort((left, right) => left.name.localeCompare(right.name))
  }, [module.resource, records])

  const filteredRecords = useMemo(() => records.filter((record) => {
    const matchesSearch = !query || Object.values(record).some((value) => String(value).toLowerCase().includes(query))
    if (!matchesSearch) return false
    if (module.resource !== 'appointments') return true

    const phoneQuery = appointmentPhoneFilter.replace(/\D/g, '')
    const recordPhone = String(record.patientPhone || '').replace(/\D/g, '')
    return (!phoneQuery || recordPhone.includes(phoneQuery))
      && (!appointmentDoctorFilter || String(record.doctorId) === appointmentDoctorFilter)
      && (!appointmentDateFilter || String(record.date).slice(0, 10) === appointmentDateFilter)
  }), [records, query, module.resource, appointmentPhoneFilter, appointmentDoctorFilter, appointmentDateFilter])

  const saveRecord = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const payload = Object.fromEntries(formData.entries())
    if (module.resource === 'appointments' && !payload.patientId) {
      onNotice('Select a patient')
      return
    }
    try {
      const record = editingRecord
        ? await module.api.update(editingRecord.id, payload)
        : await module.api.create({ ...module.defaults, ...payload })
      setRecords((current) => editingRecord
        ? current.map((item) => item.id === record.id ? record : item)
        : [record, ...current])
      const savedMessage = module.resource === 'appointments'
        ? `Appointment ${editingRecord ? 'updated' : 'booked'}. Slot ticket: ${formatAppointmentTicket(record)}`
        : `${module.singular[0].toUpperCase()}${module.singular.slice(1)} ${editingRecord ? 'updated' : 'added'}`
      onNotice(!editingRecord && module.resource === 'appointments' && record.whatsapp
        ? record.whatsapp.sent ? `${savedMessage}. WhatsApp message sent.` : `${savedMessage}. WhatsApp not sent: ${record.whatsapp.reason}.`
        : savedMessage)
      setModalOpen(false)
      setEditingRecord(null)
    } catch (error) {
      if (error?.status && error.status < 500) {
        onNotice(error.message)
        return
      }
      onError()
      onNotice('Unable to save. Check that the API is running.')
    }
  }

  const updateReportRequest = async (record, action, file) => {
    try {
      let updated
      if (action === 'approve') updated = await reportRequestsApi.approve(record.id)
      if (action === 'close') updated = await reportRequestsApi.close(record.id)
      if (action === 'upload') {
        const bytes = new Uint8Array(await file.arrayBuffer())
        let binary = ''
        for (let offset = 0; offset < bytes.length; offset += 0x8000) {
          binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000))
        }
        updated = await reportRequestsApi.uploadPdf(record.id, btoa(binary))
      }
      setRecords((current) => current.map((item) => item.id === updated.id ? updated : item))
      onNotice(action === 'approve' ? 'Report request approved' : action === 'upload' ? 'PDF submitted to patient' : 'Report request closed')
    } catch (error) {
      onNotice(error.message || 'Unable to update report request')
    }
  }

  const openReportPdf = async (record) => {
    try {
      const url = await reportRequestsApi.openPdf(record.id)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      onNotice(error.message || 'Unable to open report PDF')
    }
  }

  return (
    <section className="module-page">
      <div className="module-heading">
        <div className="module-title-group"><span className="module-icon"><Icon size={21} /></span><div><h1>{module.title}</h1><p>{module.subtitle}</p></div></div>
        {(!module.readOnly || module.allowCreate) && <button className="button button-primary" onClick={() => { setEditingRecord(null); setModalOpen(true) }}><Plus size={17} /> Add {module.singular}</button>}
      </div>
      {module.helpBlock && <aside className="settings-help-block">
        <span className="settings-help-icon">?</span>
        <div className="settings-help-copy"><strong>{module.helpBlock.title}</strong><p>{module.helpBlock.description}</p></div>
        <button className="button button-secondary" onClick={() => onNotice('Support request noted. We’ll be in touch.')}>{module.helpBlock.actionLabel}</button>
      </aside>}
      <div className="module-toolbar">
        <div className="module-tabs"><button className="module-tab active-tab">All records <span>{filteredRecords.length}</span></button><button className="module-tab">Recently viewed</button></div>
        <div className="table-tools"><label className="table-search"><Search size={16} /><input value={search} onChange={(event) => onSearch(event.target.value)} placeholder={`Search ${module.title.toLowerCase()}...`} /></label><button className="button button-secondary" onClick={() => window.print()}><Download size={15} /> Export</button></div>
      </div>
      {module.resource === 'appointments' && <div className="appointment-filter-bar">
        <label className="appointment-filter-control"><span className="visually-hidden">Search by patient phone number</span><Search size={16} /><input type="search" aria-label="Search by patient phone number" placeholder="Patient phone number" value={appointmentPhoneFilter} onChange={(event) => setAppointmentPhoneFilter(event.target.value)} /></label>
        <label className="appointment-filter-control"><span className="visually-hidden">Filter by doctor</span><select aria-label="Filter by doctor" value={appointmentDoctorFilter} onChange={(event) => setAppointmentDoctorFilter(event.target.value)}><option value="">All doctors</option>{appointmentDoctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}</option>)}</select></label>
        <label className="appointment-filter-control"><span className="visually-hidden">Filter by date</span><CalendarDays size={16} /><input type="date" aria-label="Filter by date" value={appointmentDateFilter} onChange={(event) => setAppointmentDateFilter(event.target.value)} />{appointmentDateFilter && <button className="appointment-filter-clear" type="button" aria-label="Clear date filter" title="Clear date filter" onClick={() => setAppointmentDateFilter('')}><X size={15} /></button>}</label>
      </div>}
      <div className="panel module-table-panel">
        <div className="table-scroll"><table><thead><tr><th className="check-col"><input type="checkbox" aria-label="Select all records" /></th>{module.columns.map((column) => <th key={column}>{module.resource === 'appointments' && column === 'patient' ? 'Patient name' : module.resource === 'appointments' && column === 'doctor' ? 'Doctor name' : prettyLabel(column)}</th>)}<th /></tr></thead>
          <tbody>{filteredRecords.map((record, index) => <tr key={record.id}>
            <td className="check-col"><input type="checkbox" aria-label={`Select ${record.name || record.patient || record.id}`} /></td>
            {module.columns.map((column) => <td key={column}>{column === 'status' ? <StatusBadge status={record[column]} /> : ['name', 'patient'].includes(column) ? <div className="person-cell"><PersonAvatar name={record[column]} index={index} /><strong>{record[column]}</strong></div> : column === 'notes' || column === 'detail' || column === 'address' ? <span className="truncate-cell">{displayValue(column, record[column])}</span> : column === 'pdfFileName' ? <span className="muted-cell">{record[column] ? 'Available' : 'Not submitted'}</span> : column === 'serialNumber' && module.resource === 'appointments' ? <span className="appointment-ticket">{formatAppointmentTicket(record)}</span> : <span className={['email', 'phone', 'patientPhone', 'lastVisit', 'lastActive', 'date', 'dateFrom', 'dateTo', 'time', 'issued', 'updated', 'refill'].includes(column) ? 'muted-cell' : ''}>{displayValue(column, record[column])}</span>}</td>)}
            <td>{module.resource === 'reportRequests'
              ? <ReportRequestActions record={record} role={module.currentRole} onAction={updateReportRequest} onOpenPdf={openReportPdf} />
              : !module.readOnly && <button className="row-more" aria-label={`Edit ${record.name || record.patient || module.singular}`} title="Edit record" onClick={() => { setEditingRecord(record); setModalOpen(true) }}><Pencil size={15} /></button>}</td>
          </tr>)}</tbody>
        </table>
        {!loading && filteredRecords.length === 0 && <div className="empty-state">{query ? 'No records match your search.' : 'No records yet. Add one to get started.'}</div>}
        {loading && <div className="empty-state">Loading {module.title.toLowerCase()}...</div>}
        </div>
        <div className="table-footer"><span>Showing <strong>{filteredRecords.length}</strong> records</span><div className="pagination"><button aria-label="Previous page"><ChevronLeft size={15} /></button><button className="page-number">1</button><button aria-label="Next page"><ChevronRight size={15} /></button></div></div>
      </div>
      {modalOpen && <AddRecordModal key={editingRecord?.id || 'new'} module={module} record={editingRecord} onClose={() => { setModalOpen(false); setEditingRecord(null) }} onSubmit={saveRecord} onError={onError} />}
    </section>
  )
}

function PersonAvatar({ name = '?', index = 0 }) {
  const colors = ['avatar-green', 'avatar-peach', 'avatar-lilac', 'avatar-blue', 'avatar-pink']
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((part) => part.startsWith('Dr.') ? '' : part[0]).join('').toUpperCase() || 'DR'
  return <span className={`avatar person-avatar ${colors[index % colors.length]}`}>{initials}</span>
}

function AddRecordModal({ module, record, onClose, onSubmit, onError }) {
  const [options, setOptions] = useState({})
  const [doctors, setDoctors] = useState([])
  const [selectedPatientId, setSelectedPatientId] = useState(record?.patientId ?? '')
  const [selectedDoctorId, setSelectedDoctorId] = useState(record?.doctorId ?? '')
  const [selectedSchedule, setSelectedSchedule] = useState(() => parseSchedule(record?.schedule))
  const [selectedAppointmentDate, setSelectedAppointmentDate] = useState(() => record?.date ?? getAppointmentDateLimits().min)
  const [selectedAppointmentTime, setSelectedAppointmentTime] = useState(record?.time ?? '')
  const [currentTime, setCurrentTime] = useState(() => new Date())

  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    let active = true
    Promise.all([
      ...Object.entries(module.selects || {}).map(async ([field, type]) => {
      const resource = type === 'statuses' ? `?resource=${module.resource}` : ''
      const values = await get(`/options/${type}${resource}`)
      const existingValue = record?.[field]
      const displayField = field.replace(/Id$/, '')
      const existingLabel = record?.[displayField]
      if (existingValue && !values.some((option) => String(option.id) === String(existingValue))) {
        values.push({ id: existingValue, name: existingLabel || String(existingValue) })
      }
      return [field, values]
      }),
      ...(module.resource === 'appointments' && module.selects?.doctorId ? [get('/doctors')] : []),
    ])
      .then((results) => {
        if (!active) return
        const optionEntries = results.slice(0, Object.keys(module.selects || {}).length)
        setOptions(Object.fromEntries(optionEntries))
        if (module.resource === 'appointments' && module.selects?.doctorId) setDoctors(results[results.length - 1])
      })
      .catch(() => { if (active) { setOptions({}); onError() } })
    return () => { active = false }
  }, [module, onError, record])

  useEffect(() => {
    const timer = window.setInterval(() => setCurrentTime(new Date()), 30000)
    return () => window.clearInterval(timer)
  }, [])

  const availableAppointmentSlots = useMemo(() => {
    const doctorSchedule = doctors.find((doctor) => String(doctor.id) === String(selectedDoctorId))?.schedule
    const slots = module.resource === 'appointments'
      ? slotsForDate(doctorSchedule, selectedAppointmentDate, currentTime)
      : []
    if (record?.time && !slots.some((slot) => slot.value === record.time)) {
      slots.push({ value: record.time, label: formatAppointmentSlot(record.time) })
    }
    return slots
  }, [doctors, selectedDoctorId, selectedAppointmentDate, currentTime, module.resource, record])
  const selectedDoctor = doctors.find((doctor) => String(doctor.id) === String(selectedDoctorId))
  const appointmentStatusId = record?.statusId
    ?? options.statusId?.find((status) => status.name === 'Confirmed')?.id
    ?? ''

  useEffect(() => {
    if (selectedAppointmentTime && !availableAppointmentSlots.some((slot) => slot.value === selectedAppointmentTime)) {
      setSelectedAppointmentTime('')
    }
  }, [availableAppointmentSlots, selectedAppointmentTime])

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <form className="modal" onSubmit={onSubmit}>
      <div className="modal-heading"><div><span className="eyebrow">{record ? 'EDIT RECORD' : 'NEW RECORD'}</span><h2>{record ? `Edit ${module.singular}` : `Add ${module.singular}`}</h2></div><button className="icon-button" type="button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></div>
      <div className="modal-fields">
        {module.fields.map((field) => <FormField
          key={field}
          field={field}
          module={module}
          record={record}
          options={options}
          selectedPatientId={selectedPatientId}
          selectedDoctorId={selectedDoctorId}
          availableSlots={availableAppointmentSlots}
          selectedSchedule={selectedSchedule}
          selectedAppointmentDate={selectedAppointmentDate}
          selectedAppointmentTime={selectedAppointmentTime}
          onPatientChange={setSelectedPatientId}
          onDoctorChange={setSelectedDoctorId}
          onScheduleChange={setSelectedSchedule}
          onAppointmentDateChange={(date) => { setSelectedAppointmentDate(date); setSelectedAppointmentTime('') }}
          onAppointmentTimeChange={setSelectedAppointmentTime}
        />)}
        {module.resource === 'appointments' && <>
          <input type="hidden" name="departmentId" value={selectedDoctor?.departmentId ?? ''} />
          <input type="hidden" name="statusId" value={appointmentStatusId} />
        </>}
      </div>
      <div className="modal-footer"><button className="button button-secondary" type="button" onClick={onClose}>Cancel</button><button className="button button-primary" type="submit"><FilePlus2 size={16} /> {record ? 'Update' : 'Save'} {module.singular}</button></div>
    </form>
  </div>
}

function inputType(field) {
  if (field === 'password') return 'password'
  if (field === 'email') return 'email'
  if (field === 'phone') return 'tel'
  if (['date', 'issued', 'dateFrom', 'dateTo'].includes(field)) return 'date'
  if (field === 'age' || field === 'amount') return 'number'
  if (field === 'time') return 'time'
  return 'text'
}

function getAppointmentDateLimits(now = new Date()) {
  const today = now
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const toDateInputValue = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  return { min: toDateInputValue(today), max: toDateInputValue(tomorrow) }
}

function isRequired(module, record, field) {
  if (record && module.optionalFields?.includes(field)) return false
  if (!record && module.requiredOnCreate?.includes(field)) return true
  return !module.optionalFields?.includes(field)
}

function FormField({ field, module, record, options, selectedPatientId, selectedDoctorId, availableSlots, selectedSchedule, selectedAppointmentDate, selectedAppointmentTime, onPatientChange, onDoctorChange, onScheduleChange, onAppointmentDateChange, onAppointmentTimeChange }) {
  const wide = ['notes', 'message', 'detail', 'address', 'schedule'].includes(field)
  const required = isRequired(module, record, field)
  const label = fieldLabels[field] || prettyLabel(field)
  const appointmentDateLimits = field === 'date' && module.resource === 'appointments' && !record
    ? getAppointmentDateLimits()
    : {}

  let control
  if (field === 'schedule' && module.resource === 'doctors') {
    control = <div className="doctor-slot-picker">
      <div className="doctor-slot-grid">
        {appointmentSlots.map((slot, index) => <label className="doctor-slot-option" key={slot.value}>
          <input
            type="checkbox"
            value={slot.value}
            checked={selectedSchedule.includes(slot.value)}
            required={selectedSchedule.length === 0 && index === 0}
            onChange={(event) => onScheduleChange((current) => event.target.checked
              ? [...current, slot.value]
              : current.filter((value) => value !== slot.value))}
          />
          <span>{slot.label}</span>
        </label>)}
      </div>
      <input type="hidden" name="schedule" value={selectedSchedule.join(',')} />
    </div>
  } else if (field === 'date' && module.resource === 'appointments') {
    control = <input
      name={field}
      required={required}
      type="date"
      value={selectedAppointmentDate}
      min={appointmentDateLimits.min}
      max={appointmentDateLimits.max}
      onChange={(event) => onAppointmentDateChange(event.target.value)}
    />
  } else if (field === 'time' && module.resource === 'appointments') {
    control = <select name={field} required={required} value={selectedAppointmentTime} onChange={(event) => onAppointmentTimeChange(event.target.value)} disabled={!selectedDoctorId || availableSlots.length === 0}>
      <option value="">{selectedDoctorId ? 'Select available time slot' : 'Select a doctor first'}</option>
      {availableSlots.map((slot) => <option key={slot.value} value={slot.value}>{slot.label}</option>)}
    </select>
  } else if (field === 'patientId' && module.resource === 'appointments') {
    control = <PatientSearchSelect
      options={options[field] || []}
      value={selectedPatientId}
      onChange={onPatientChange}
      required={required}
    />
  } else if (module.selects?.[field]) {
    control = (
      <select key={`${field}-${options[field]?.length || 0}`} name={field} required defaultValue={record?.[field] ?? ''} onChange={field === 'doctorId' && module.resource === 'appointments' ? (event) => { onDoctorChange(event.target.value); onAppointmentTimeChange('') } : undefined}>
        <option value="">Select {label.toLowerCase()}</option>
        {(options[field] || []).map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
      </select>
    )
  } else if (module.staticOptions?.[field]) {
    control = (
      <select name={field} required={required} defaultValue={record?.[field] ?? ''}>
        <option value="">Select {label.toLowerCase()}</option>
        {module.staticOptions[field].map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
    )
  } else if (wide) {
    control = <textarea name={field} rows="3" required={required} defaultValue={record?.[field] ?? ''} placeholder={`Enter ${label.toLowerCase()}`} />
  } else {
    const isPatientPhone = field === 'phone' && module.resource === 'patients'
    const defaultValue = isPatientPhone
      ? String(record?.phone ?? '').replace(/\D/g, '').slice(-10)
      : field === 'password' ? '' : record?.[field] ?? ''
    control = (
      <input
        name={field}
        required={required}
        defaultValue={defaultValue}
        autoComplete={field === 'password' ? 'new-password' : undefined}
        inputMode={isPatientPhone ? 'numeric' : field === 'phone' ? 'tel' : undefined}
        pattern={isPatientPhone ? '[0-9]{10}' : undefined}
        minLength={isPatientPhone ? 10 : field === 'password' ? 8 : undefined}
        title={isPatientPhone ? 'Enter exactly 10 digits without a country code' : undefined}
        placeholder={field === 'password' && record ? 'Leave blank to keep current password' : field === 'time' ? '09:30 AM' : `Enter ${label.toLowerCase()}`}
        type={inputType(field)}
        step={field === 'amount' ? '0.01' : undefined}
        min={appointmentDateLimits.min}
        max={appointmentDateLimits.max}
      />
    )
  }

  if (field === 'schedule' && module.resource === 'doctors') {
    return <div className="field-wide doctor-schedule-field"><span>{label}</span>{control}</div>
  }
  if (field === 'patientId' && module.resource === 'appointments') {
    return <div className="appointment-patient-field"><label htmlFor="appointment-patient-select">{label}</label>{control}</div>
  }
  return <label className={wide ? 'field-wide' : ''}><span>{label}</span>{control}</label>
}

function PatientSearchSelect({ options, value, onChange, required }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const rootRef = useRef(null)
  const selectedPatient = options.find((option) => String(option.id) === String(value))
  const normalizedQuery = query.trim().toLowerCase()
  const queryDigits = query.replace(/\D/g, '')
  const filteredOptions = options.filter((option) => {
    const name = String(option.name || '')
    const phone = String(option.phone || '')
    return `${name} ${phone}`.toLowerCase().includes(normalizedQuery)
      || (queryDigits && phone.replace(/\D/g, '').includes(queryDigits))
  })

  useEffect(() => {
    if (!open) return undefined
    const closeOnOutsideClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    return () => document.removeEventListener('mousedown', closeOnOutsideClick)
  }, [open])

  return <div className="appointment-patient-select" ref={rootRef}>
    <input type="hidden" name="patientId" value={value} />
    <button
      id="appointment-patient-select"
      className="appointment-patient-trigger"
      type="button"
      aria-haspopup="listbox"
      aria-expanded={open}
      aria-required={required}
      aria-label={selectedPatient ? `Patient: ${selectedPatient.name}${selectedPatient.phone ? ` (${selectedPatient.phone})` : ''}` : 'Select patient'}
      onClick={() => { setOpen((current) => !current); setQuery('') }}
    >
      <span>{selectedPatient ? `${selectedPatient.name}${selectedPatient.phone ? ` (${selectedPatient.phone})` : ''}` : 'Select patient'}</span>
      <ChevronDown size={16} />
    </button>
    {open && <div className="appointment-patient-menu">
      <label className="appointment-patient-search">
        <Search size={15} />
        <input
          autoFocus
          type="search"
          aria-label="Search patients by name or phone number"
          placeholder="Search name or phone number"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false) }}
        />
      </label>
      <div className="appointment-patient-options" role="listbox" aria-label="Patients">
        {filteredOptions.map((option) => <button
          key={option.id}
          type="button"
          role="option"
          aria-selected={String(option.id) === String(value)}
          className="appointment-patient-option"
          onClick={() => { onChange(option.id); setOpen(false); setQuery('') }}
        >
          <span>{option.name}</span>
          {option.phone && <small>{option.phone}</small>}
        </button>)}
        {filteredOptions.length === 0 && <p className="appointment-patient-empty">No patients found</p>}
      </div>
    </div>}
  </div>
}

function ReportRequestActions({ record, role, onAction, onOpenPdf }) {
  const isPatient = role === 'Patient'
  const canProcess = role === 'Administrator'
    || (record.reportType === 'Billing' ? role === 'Billing manager' : role === 'Receptionist')
  const inputId = `report-pdf-${record.id}`
  return <div className="report-actions">
    {isPatient && record.pdfFileName && <button className="button button-secondary compact-action" onClick={() => onOpenPdf(record)}>View PDF</button>}
    {!isPatient && canProcess && record.status === 'Requested' && <button className="button button-secondary compact-action" onClick={() => onAction(record, 'approve')}>Approve</button>}
    {!isPatient && canProcess && ['Approved', 'In progress'].includes(record.status) && <>
      <input className="visually-hidden" id={inputId} type="file" accept="application/pdf,.pdf" onChange={(event) => { const file = event.target.files?.[0]; if (file) onAction(record, 'upload', file); event.target.value = '' }} />
      <button className="button button-secondary compact-action" onClick={() => document.getElementById(inputId)?.click()}>Submit PDF</button>
    </>}
    {record.status !== 'Closed' && <button className="button button-secondary compact-action" onClick={() => onAction(record, 'close')}>Close</button>}
  </div>
}