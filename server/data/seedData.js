export const seedData = {
  patients: [
    { id: 'PT-2048', name: 'Olivia Rhye', email: 'olivia.rhye@email.com', phone: '+1 (415) 555-0132', age: 32, gender: 'Female', lastVisit: 'Today, 9:30 AM', status: 'Active' },
    { id: 'PT-2047', name: 'Phoenix Baker', email: 'phoenix.baker@email.com', phone: '+1 (415) 555-0190', age: 28, gender: 'Male', lastVisit: 'Today, 10:15 AM', status: 'Active' },
    { id: 'PT-2046', name: 'Lana Steiner', email: 'lana.steiner@email.com', phone: '+1 (415) 555-0104', age: 45, gender: 'Female', lastVisit: 'Yesterday', status: 'Follow-up' },
    { id: 'PT-2045', name: 'Demi Wilkinson', email: 'demi.wilkinson@email.com', phone: '+1 (415) 555-0148', age: 36, gender: 'Female', lastVisit: 'Nov 24, 2026', status: 'Active' },
    { id: 'PT-2044', name: 'Candice Wu', email: 'candice.wu@email.com', phone: '+1 (415) 555-0182', age: 51, gender: 'Female', lastVisit: 'Nov 23, 2026', status: 'Discharged' },
  ],
  appointments: [
    { id: 'AP-1001', patient: 'Olivia Rhye', doctor: 'Dr. Sarah Chen', department: 'Cardiology', date: 'Nov 25, 2026', time: '09:30 AM', status: 'Checked in' },
    { id: 'AP-1002', patient: 'Phoenix Baker', doctor: 'Dr. James Miller', department: 'Neurology', date: 'Nov 25, 2026', time: '10:15 AM', status: 'Confirmed' },
    { id: 'AP-1003', patient: 'Lana Steiner', doctor: 'Dr. Priya Patel', department: 'Pediatrics', date: 'Nov 25, 2026', time: '11:00 AM', status: 'Waiting' },
    { id: 'AP-1004', patient: 'Demi Wilkinson', doctor: 'Dr. Sarah Chen', department: 'Cardiology', date: 'Nov 25, 2026', time: '11:45 AM', status: 'Confirmed' },
    { id: 'AP-1005', patient: 'Candice Wu', doctor: 'Dr. Alex Kim', department: 'Orthopedics', date: 'Nov 25, 2026', time: '01:30 PM', status: 'Cancelled' },
  ],
  doctors: [
    { id: 'DR-031', name: 'Dr. Sarah Chen', specialty: 'Cardiology', email: 'sarah.chen@wellnest.com', phone: '+1 (415) 555-0201', schedule: 'Mon – Fri', status: 'Available' },
    { id: 'DR-032', name: 'Dr. James Miller', specialty: 'Neurology', email: 'james.miller@wellnest.com', phone: '+1 (415) 555-0202', schedule: 'Mon – Thu', status: 'In consultation' },
    { id: 'DR-033', name: 'Dr. Priya Patel', specialty: 'Pediatrics', email: 'priya.patel@wellnest.com', phone: '+1 (415) 555-0203', schedule: 'Tue – Sat', status: 'Available' },
    { id: 'DR-034', name: 'Dr. Alex Kim', specialty: 'Orthopedics', email: 'alex.kim@wellnest.com', phone: '+1 (415) 555-0204', schedule: 'Mon – Fri', status: 'Off duty' },
  ],
  users: [
    { id: 'US-014', name: 'Morgan Lee', phone: '+14155550100', email: 'morgan.lee@wellnest.com', role: 'Administrator', lastActive: 'Just now', status: 'Active' },
    { id: 'US-015', name: 'Jamie Rivera', phone: '+14155550101', email: 'jamie.rivera@wellnest.com', role: 'Receptionist', lastActive: '12 min ago', status: 'Active' },
    { id: 'US-016', name: 'Taylor Brooks', phone: '+14155550102', email: 'taylor.brooks@wellnest.com', role: 'Billing manager', lastActive: '1 hr ago', status: 'Active' },
  ],
  billing: [
    { id: 'INV-2084', patient: 'Olivia Rhye', service: 'Cardiology consultation', date: 'Nov 25, 2026', amount: '$240.00', status: 'Paid' },
    { id: 'INV-2083', patient: 'Phoenix Baker', service: 'Neurology consultation', date: 'Nov 25, 2026', amount: '$185.00', status: 'Pending' },
    { id: 'INV-2082', patient: 'Lana Steiner', service: 'Pediatric check-up', date: 'Nov 24, 2026', amount: '$120.00', status: 'Overdue' },
    { id: 'INV-2081', patient: 'Demi Wilkinson', service: 'ECG & consultation', date: 'Nov 24, 2026', amount: '$320.00', status: 'Paid' },
  ],
  prescriptions: [
    { id: 'RX-3011', patient: 'Olivia Rhye', doctor: 'Dr. Sarah Chen', medication: 'Atorvastatin · 10mg', issued: 'Nov 25, 2026', refill: '30 days', status: 'Active' },
    { id: 'RX-3010', patient: 'Phoenix Baker', doctor: 'Dr. James Miller', medication: 'Sumatriptan · 50mg', issued: 'Nov 25, 2026', refill: 'As needed', status: 'Active' },
    { id: 'RX-3009', patient: 'Lana Steiner', doctor: 'Dr. Priya Patel', medication: 'Amoxicillin · 250mg', issued: 'Nov 24, 2026', refill: '7 days', status: 'Completed' },
  ],
  consultations: [
    { id: 'CS-0891', patient: 'Olivia Rhye', doctor: 'Dr. Sarah Chen', department: 'Cardiology', date: 'Nov 25, 2026', notes: 'Routine heart health review', status: 'In progress' },
    { id: 'CS-0890', patient: 'Phoenix Baker', doctor: 'Dr. James Miller', department: 'Neurology', date: 'Nov 25, 2026', notes: 'Recurring migraine assessment', status: 'Scheduled' },
    { id: 'CS-0889', patient: 'Demi Wilkinson', doctor: 'Dr. Sarah Chen', department: 'Cardiology', date: 'Nov 24, 2026', notes: 'ECG follow-up', status: 'Completed' },
  ],
  reports: [
    { id: 'RP-112', name: 'Daily patient census', category: 'Operations', updated: 'Today, 8:00 AM', format: 'PDF', status: 'Ready' },
    { id: 'RP-111', name: 'Revenue summary · November', category: 'Finance', updated: 'Yesterday', format: 'XLSX', status: 'Ready' },
    { id: 'RP-110', name: 'Appointment utilization', category: 'Clinical', updated: 'Nov 23, 2026', format: 'PDF', status: 'Ready' },
  ],
  settings: [
    { id: 'ST-01', name: 'General information', detail: 'Hospital name, contact details, and address', status: 'Configured' },
    { id: 'ST-02', name: 'Departments & services', detail: 'Manage care teams and appointment types', status: 'Configured' },
    { id: 'ST-03', name: 'Notifications', detail: 'Email and in-app notification preferences', status: 'Enabled' },
    { id: 'ST-04', name: 'Security & access', detail: 'Roles, permissions, and sign-in policy', status: 'Review' },
  ],
}