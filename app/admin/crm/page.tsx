// ============================================
// CRM DASHBOARD
// Next.js App Router - /admin/crm
// ============================================
//
// Displays:
// - Student list with status
// - Lead stage tracking (Inquiry → Enrolled)
// - Enrollment expiration dates
// - Quick actions (email, WhatsApp, view details)
//
// Replaces: Streak CRM, Wix Contacts, manual spreadsheets
//
// Features:
// - Real-time data from Single Box database
// - Filter by lead status, enrollment status
// - Search by name/email
// - Quick actions for communication
// - Expiry date highlighting (red < 30 days)
//
// ============================================

'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

// ============================================
// TYPES
// ============================================

interface Student {
  id: string
  email: string
  firstName?: string
  lastName?: string
  phoneNumber?: string
  leadStatus: LeadStatus
  complianceStatus: ComplianceStatus
  createdAt: string
  labels: Label[]
  enrollments: Enrollment[]
  _count?: {
    payments: number
    notes: number
  }
}

interface Label {
  id: string
  name: string
  color?: string
  category: string
}

interface Enrollment {
  id: string
  enrolledAt: string
  expiresAt: string
  status: EnrollmentStatus
  paymentPlan?: PaymentPlanType | null
  course: {
    id: string
    name: string
    sku: string
  }
}

enum LeadStatus {
  INQUIRY = 'INQUIRY',
  QUALIFIED = 'QUALIFIED',
  CONSULT_SCHEDULED = 'CONSULT_SCHEDULED',
  CONSULT_COMPLETED = 'CONSULT_COMPLETED',
  PROPOSAL_SENT = 'PROPOSAL_SENT',
  PAYMENT_PENDING = 'PAYMENT_PENDING',
  ENROLLED = 'ENROLLED',
  GRADUATED = 'GRADUATED',
  INACTIVE = 'INACTIVE',
  LOST = 'LOST',
}

enum ComplianceStatus {
  PENDING = 'PENDING',
  COMPLIANT = 'COMPLIANT',
  OPTED_OUT = 'OPTED_OUT',
  BOUNCED = 'BOUNCED',
  COMPLIANCE_REVIEW = 'COMPLIANCE_REVIEW',
}

enum EnrollmentStatus {
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  COMPLETED = 'COMPLETED',
  EXPIRED = 'EXPIRED',
  CANCELLED = 'CANCELLED',
  REFUNDED = 'REFUNDED',
}

enum PaymentPlanType {
  FULL_UPFRONT = 'FULL_UPFRONT',
  THREE_MONTH = 'THREE_MONTH',
  SIX_MONTH = 'SIX_MONTH',
  CUSTOM = 'CUSTOM',
}

// ============================================
// LEAD STATUS CONFIG
// Order and display settings
// ============================================

const LEAD_STATUS_CONFIG: Record<LeadStatus, { label: string; color: string; order: number }> = {
  [LeadStatus.INQUIRY]: { label: 'Inquiry', color: 'bg-gray-100 text-gray-700', order: 1 },
  [LeadStatus.QUALIFIED]: { label: 'Qualified', color: 'bg-blue-100 text-blue-700', order: 2 },
  [LeadStatus.CONSULT_SCHEDULED]: { label: 'Consult Scheduled', color: 'bg-purple-100 text-purple-700', order: 3 },
  [LeadStatus.CONSULT_COMPLETED]: { label: 'Consult Completed', color: 'bg-indigo-100 text-indigo-700', order: 4 },
  [LeadStatus.PROPOSAL_SENT]: { label: 'Proposal Sent', color: 'bg-yellow-100 text-yellow-700', order: 5 },
  [LeadStatus.PAYMENT_PENDING]: { label: 'Payment Pending', color: 'bg-orange-100 text-orange-700', order: 6 },
  [LeadStatus.ENROLLED]: { label: 'Enrolled', color: 'bg-green-100 text-green-700', order: 7 },
  [LeadStatus.GRADUATED]: { label: 'Graduated', color: 'bg-emerald-100 text-emerald-700', order: 8 },
  [LeadStatus.INACTIVE]: { label: 'Inactive', color: 'bg-gray-100 text-gray-500', order: 9 },
  [LeadStatus.LOST]: { label: 'Lost', color: 'bg-red-100 text-red-700', order: 10 },
}

// ============================================
// PAGE COMPONENT
// ============================================

export default function CRMDashboardPage() {
  // State
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<LeadStatus | 'ALL'>('ALL')
  const [enrollmentFilter, setEnrollmentFilter] = useState<'ALL' | 'ACTIVE' | 'EXPIRING' | 'EXPIRED'>('ALL')
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null)

  // Fetch students on mount
  useEffect(() => {
    fetchStudents()
  }, [])

  async function fetchStudents() {
    setLoading(true)
    try {
      const response = await fetch('/api/admin/students')
      if (!response.ok) throw new Error('Failed to fetch students')
      const data = await response.json()
      setStudents(data.students || [])
    } catch (error) {
      console.error('Error fetching students:', error)
    } finally {
      setLoading(false)
    }
  }

  // Filter students
  const filteredStudents = students.filter((student) => {
    // Search filter
    const searchLower = searchQuery.toLowerCase()
    const matchesSearch =
      student.email.toLowerCase().includes(searchLower) ||
      `${student.firstName || ''} ${student.lastName || ''}`.toLowerCase().includes(searchLower)

    // Status filter
    const matchesStatus = statusFilter === 'ALL' || student.leadStatus === statusFilter

    // Enrollment filter
    let matchesEnrollment = true
    if (enrollmentFilter !== 'ALL') {
      const activeEnrollment = student.enrollments.find((e) => e.status === EnrollmentStatus.ACTIVE)
      if (!activeEnrollment) {
        matchesEnrollment = false
      } else if (enrollmentFilter === 'EXPIRING') {
        const daysUntilExpiry = Math.ceil(
          (new Date(activeEnrollment.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        )
        matchesEnrollment = daysUntilExpiry <= 30 && daysUntilExpiry > 0
      } else if (enrollmentFilter === 'EXPIRED') {
        matchesEnrollment = new Date(activeEnrollment.expiresAt) < new Date()
      }
    }

    return matchesSearch && matchesStatus && matchesEnrollment
  })

  // Calculate stats
  const stats = {
    total: students.length,
    enrolled: students.filter((s) => s.leadStatus === LeadStatus.ENROLLED).length,
    inPipeline: students.filter((s) =>
      [LeadStatus.INQUIRY, LeadStatus.QUALIFIED, LeadStatus.CONSULT_SCHEDULED, LeadStatus.PROPOSAL_SENT].includes(
        s.leadStatus
      )
    ).length,
    expiringSoon: students.filter((s) => {
      const activeEnrollment = s.enrollments.find((e) => e.status === EnrollmentStatus.ACTIVE)
      if (!activeEnrollment) return false
      const daysUntilExpiry = Math.ceil(
        (new Date(activeEnrollment.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      )
      return daysUntilExpiry <= 30 && daysUntilExpiry > 0
    }).length,
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">CRM Dashboard</h1>
              <p className="text-sm text-gray-500">Akasha Yoga Academy - Single Box</p>
            </div>
            <div className="flex gap-3">
              <Link
                href="/admin/crm/new"
                className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition"
              >
                + Add Student
              </Link>
              <button
                onClick={fetchStudents}
                className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
              >
                Refresh
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <StatCard label="Total Students" value={stats.total} icon="👥" color="purple" />
          <StatCard label="Active Enrolled" value={stats.enrolled} icon="✓" color="green" />
          <StatCard label="In Pipeline" value={stats.inPipeline} icon="📊" color="blue" />
          <StatCard label="Expiring Soon" value={stats.expiringSoon} icon="⏰" color="orange" />
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            {/* Search */}
            <div className="flex-1">
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
            </div>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as LeadStatus | 'ALL')}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            >
              <option value="ALL">All Lead Stages</option>
              {Object.entries(LEAD_STATUS_CONFIG).map(([key, { label }]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>

            {/* Enrollment Filter */}
            <select
              value={enrollmentFilter}
              onChange={(e) => setEnrollmentFilter(e.target.value as typeof enrollmentFilter)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
            >
              <option value="ALL">All Enrollments</option>
              <option value="ACTIVE">Active Only</option>
              <option value="EXPIRING">Expiring Soon (≤30 days)</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </div>

          {/* Results count */}
          <p className="text-sm text-gray-500 mt-3">
            Showing {filteredStudents.length} of {students.length} students
          </p>
        </div>

        {/* Students Table */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading students...</div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-8 text-center text-gray-500">No students found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Email
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Lead Stage
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Compliance
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Enrollment
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Expires
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Payment Plan
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredStudents.map((student) => {
                    const activeEnrollment = student.enrollments.find(
                      (e) => e.status === EnrollmentStatus.ACTIVE
                    )
                    const expiresAt = activeEnrollment?.expiresAt
                      ? new Date(activeEnrollment.expiresAt)
                      : null
                    const daysUntilExpiry = expiresAt
                      ? Math.ceil((expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                      : null
                    const isExpiringSoon = daysUntilExpiry !== null && daysUntilExpiry <= 30 && daysUntilExpiry > 0
                    const isExpired = daysUntilExpiry !== null && daysUntilExpiry <= 0

                    return (
                      <tr key={student.id} className="hover:bg-gray-50 transition">
                        {/* Name */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="h-8 w-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 font-medium text-sm">
                              {(student.firstName || student.email)[0].toUpperCase()}
                            </div>
                            <div className="ml-3">
                              <div className="text-sm font-medium text-gray-900">
                                {student.firstName && student.lastName
                                  ? `${student.firstName} ${student.lastName}`
                                  : student.firstName || student.email.split('@')[0]}
                              </div>
                              {/* Labels */}
                              {student.labels.length > 0 && (
                                <div className="flex gap-1 mt-1">
                                  {student.labels.slice(0, 2).map((label) => (
                                    <span
                                      key={label.id}
                                      className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600"
                                    >
                                      {label.name}
                                    </span>
                                  ))}
                                  {student.labels.length > 2 && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
                                      +{student.labels.length - 2}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Email */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">{student.email}</div>
                          {student.phoneNumber && (
                            <div className="text-sm text-gray-500">{student.phoneNumber}</div>
                          )}
                        </td>

                        {/* Lead Stage */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                              LEAD_STATUS_CONFIG[student.leadStatus].color
                            }`}
                          >
                            {LEAD_STATUS_CONFIG[student.leadStatus].label}
                          </span>
                        </td>

                        {/* Compliance Status */}
                        <td className="px-6 py-4 whitespace-nowrap">
                          <ComplianceBadge status={student.complianceStatus} />
                        </td>

                        {/* Enrollment */}
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {activeEnrollment ? (
                            <span className="text-green-600 font-medium">
                              {activeEnrollment.course.name}
                            </span>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>

                        {/* Expires */}
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          {expiresAt ? (
                            <div>
                              <div
                                className={`font-medium ${
                                  isExpired
                                    ? 'text-red-600'
                                    : isExpiringSoon
                                      ? 'text-orange-600'
                                      : 'text-gray-900'
                                }`}
                              >
                                {expiresAt.toLocaleDateString()}
                              </div>
                              {daysUntilExpiry !== null && (
                                <div
                                  className={`text-xs ${
                                    isExpired
                                      ? 'text-red-500'
                                      : isExpiringSoon
                                        ? 'text-orange-500'
                                        : 'text-gray-500'
                                  }`}
                                >
                                  {isExpired
                                    ? 'Expired'
                                    : isExpiringSoon
                                      ? `${daysUntilExpiry} days left`
                                      : `${daysUntilExpiry} days`}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>

                        {/* Payment Plan */}
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          {activeEnrollment?.paymentPlan ? (
                            <PaymentPlanBadge plan={activeEnrollment.paymentPlan} />
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <div className="flex items-center justify-end gap-2">
                            <QuickActionButton
                              tooltip="Send Email"
                              icon="✉️"
                              onClick={() => handleSendEmail(student)}
                            />
                            <QuickActionButton
                              tooltip="Send WhatsApp"
                              icon="💬"
                              onClick={() => handleSendWhatsApp(student)}
                            />
                            <Link
                              href={`/admin/crm/${student.id}`}
                              className="text-purple-600 hover:text-purple-900"
                            >
                              View
                            </Link>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Student Detail Modal (simplified) */}
      {selectedStudent && (
        <StudentDetailModal student={selectedStudent} onClose={() => setSelectedStudent(null)} />
      )}
    </div>
  )
}

// ============================================
// SUB-COMPONENTS
// ============================================

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string
  value: number
  icon: string
  color: 'purple' | 'green' | 'blue' | 'orange'
}) {
  const colors = {
    purple: 'bg-purple-50 border-purple-200',
    green: 'bg-green-50 border-green-200',
    blue: 'bg-blue-50 border-blue-200',
    orange: 'bg-orange-50 border-orange-200',
  }

  return (
    <div className={`p-4 rounded-lg border ${colors[color]}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{label}</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{value}</p>
        </div>
        <span className="text-3xl">{icon}</span>
      </div>
    </div>
  )
}

function ComplianceBadge({ status }: { status: ComplianceStatus }) {
  const config: Record<ComplianceStatus, { label: string; color: string }> = {
    [ComplianceStatus.PENDING]: { label: 'Pending', color: 'bg-yellow-100 text-yellow-700' },
    [ComplianceStatus.COMPLIANT]: { label: 'Compliant', color: 'bg-green-100 text-green-700' },
    [ComplianceStatus.OPTED_OUT]: { label: 'Opted Out', color: 'bg-red-100 text-red-700' },
    [ComplianceStatus.BOUNCED]: { label: 'Bounced', color: 'bg-red-100 text-red-700' },
    [ComplianceStatus.COMPLIANCE_REVIEW]: {
      label: 'Review',
      color: 'bg-orange-100 text-orange-700',
    },
  }

  const { label, color } = config[status]

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${color}`}
    >
      {label}
    </span>
  )
}

function PaymentPlanBadge({ plan }: { plan: PaymentPlanType }) {
  const config: Record<PaymentPlanType, { label: string; color: string }> = {
    [PaymentPlanType.FULL_UPFRONT]: {
      label: 'Full Upfront',
      color: 'bg-blue-100 text-blue-700',
    },
    [PaymentPlanType.THREE_MONTH]: {
      label: '3-Month Plan',
      color: 'bg-purple-100 text-purple-700',
    },
    [PaymentPlanType.SIX_MONTH]: {
      label: '6-Month Plan',
      color: 'bg-indigo-100 text-indigo-700',
    },
    [PaymentPlanType.CUSTOM]: { label: 'Custom', color: 'bg-gray-100 text-gray-700' },
  }

  const { label, color } = config[plan]

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${color}`}>
      {label}
    </span>
  )
}

function QuickActionButton({
  tooltip,
  icon,
  onClick,
}: {
  tooltip: string
  icon: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="p-2 hover:bg-gray-100 rounded-lg transition"
      title={tooltip}
    >
      {icon}
    </button>
  )
}

function StudentDetailModal({
  student,
  onClose,
}: {
  student: Student
  onClose: () => void
}) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-xl max-w-2xl w-full max-h-[90vh] overflow-auto">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Student Details</h2>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg"
            >
              ✕
            </button>
          </div>
        </div>
        <div className="p-6">
          <p className="text-gray-500">Student detail modal content...</p>
        </div>
      </div>
    </div>
  )
}

// ============================================
// ACTION HANDLERS
// ============================================

function handleSendEmail(student: Student) {
  // Open email composer with student email
  window.location.href = `mailto:${student.email}`
}

function handleSendWhatsApp(student: Student) {
  // Open WhatsApp with student phone number
  if (student.phoneNumber) {
    const phone = student.phoneNumber.replace(/\D/g, '')
    window.open(`https://wa.me/${phone}`, '_blank')
  } else {
    alert('No phone number on file')
  }
}
