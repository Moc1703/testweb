// ============================================
// PRISMA SEED FILE
// Run with: pnpm db:seed
// ============================================

import { PrismaClient, LeadStatus, ComplianceStatus, EnrollmentStatus } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // Clean existing data
  await prisma.moduleProgress.deleteMany({})
  await prisma.enrollment.deleteMany({})
  await prisma.payment.deleteMany({})
  await prisma.student.deleteMany({})
  await prisma.course.deleteMany({})
  console.log('✅ Cleaned existing data')

  // Create courses
  const ytt200 = await prisma.course.create({
    data: {
      name: '200-Hour Yoga Teacher Training',
      sku: 'YTT-200',
      description: 'Comprehensive certification covering yoga philosophy, asana, pranayama, anatomy, and teaching methodology.',
      basePrice: 649,
      salePrice: 649,
      durationDays: 365,
      maxStudents: 50,
      isActive: true,
    },
  })

  const ytt300 = await prisma.course.create({
    data: {
      name: '300-Hour Advanced Yoga Teacher Training',
      sku: 'YTT-300',
      description: 'Advanced certification for experienced yoga teachers.',
      basePrice: 899,
      durationDays: 365,
      maxStudents: 25,
      isActive: true,
    },
  })

  console.log('✅ Created courses:', ytt200.sku, ytt300.sku)

  // Create test students
  const student1 = await prisma.student.create({
    data: {
      email: 'jane@example.com',
      firstName: 'Jane',
      lastName: 'Smith',
      phoneNumber: '+15550123456',
      leadStatus: LeadStatus.ENROLLED,
      complianceStatus: ComplianceStatus.COMPLIANT,
    },
  })

  const student2 = await prisma.student.create({
    data: {
      email: 'john@example.com',
      firstName: 'John',
      lastName: 'Doe',
      phoneNumber: '+15550234567',
      leadStatus: LeadStatus.PAYMENT_PENDING,
      complianceStatus: ComplianceStatus.COMPLIANT,
    },
  })

  const student3 = await prisma.student.create({
    data: {
      email: 'sarah@example.com',
      firstName: 'Sarah',
      lastName: 'Johnson',
      phoneNumber: '+15550345678',
      leadStatus: LeadStatus.INQUIRY,
      complianceStatus: ComplianceStatus.PENDING,
    },
  })

  console.log('✅ Created students:', student1.email, student2.email, student3.email)

  // Create enrollments
  const now = new Date()
  const oneYearFromNow = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000)
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

  const enrollment1 = await prisma.enrollment.create({
    data: {
      studentId: student1.id,
      courseId: ytt200.id,
      enrolledAt: thirtyDaysAgo,
      expiresAt: oneYearFromNow,
      status: EnrollmentStatus.ACTIVE,
      paymentPlan: 'FULL_UPFRONT',
      modulesCompleted: 3,
      totalModules: 8,
      lastProgressAt: now,
    },
  })

  const enrollment2 = await prisma.enrollment.create({
    data: {
      studentId: student2.id,
      courseId: ytt200.id,
      enrolledAt: now,
      expiresAt: oneYearFromNow,
      status: EnrollmentStatus.ACTIVE,
      paymentPlan: 'THREE_MONTH',
      modulesCompleted: 0,
      totalModules: 8,
    },
  })

  console.log('✅ Created enrollments')

  // Create payments
  await prisma.payment.create({
    data: {
      studentId: student1.id,
      enrollmentId: enrollment1.id,
      paypalTransactionId: 'paypal_tx_12345',
      paypalOrderId: 'paypal_order_12345',
      amount: 649,
      currency: 'USD',
      status: 'COMPLETED',
      paymentPlan: 'FULL_UPFRONT',
      paymentFor: 'YTT-200 - Full Payment',
      processedAt: thirtyDaysAgo,
    },
  })

  await prisma.payment.create({
    data: {
      studentId: student2.id,
      enrollmentId: enrollment2.id,
      paypalTransactionId: 'paypal_tx_67890',
      amount: 216.33,
      currency: 'USD',
      status: 'COMPLETED',
      paymentPlan: 'THREE_MONTH',
      cycleNumber: 1,
      totalCycles: 3,
      paymentFor: 'YTT-200 - Month 1 of 3',
      processedAt: now,
    },
  })

  console.log('✅ Created payments')

  // Create labels
  const leadLabel = await prisma.label.create({
    data: {
      name: 'Lead - Website',
      color: '#3B82F6',
      category: 'LEAD_SOURCE',
      description: 'Leads that came through the website form',
    },
  })

  const interestedLabel = await prisma.label.create({
    data: {
      name: 'High Interest',
      color: '#10B981',
      category: 'INTEREST_LEVEL',
      description: 'Student showing high interest in enrolling',
    },
  })

  console.log('✅ Created labels')

  // Assign labels to students
  await prisma.studentLabel.create({
    data: {
      studentId: student2.id,
      labelId: leadLabel.id,
    },
  })

  await prisma.studentLabel.create({
    data: {
      studentId: student2.id,
      labelId: interestedLabel.id,
    },
  })

  console.log('✅ Assigned labels')

  // Create a sample vector for RAG testing
  // Note: This uses raw SQL because pgvector is not a native Prisma type
  try {
    await prisma.$executeRaw`
      INSERT INTO materia_vectors (id, title, content, "sourceType", "metadata", tags)
      VALUES (
        'test-vector-1',
        'What is Yoga?',
        'Yoga is a practice that connects the body, breath, and mind. The word "yoga" comes from the Sanskrit root "yuj," meaning to yoke or unite. This union refers to the integration of individual consciousness with universal consciousness.',
        'PHILOSOPHY_NOTE',
        '{"courseId": "YTT-200", "moduleId": "mod-1"}'::jsonb,
        ARRAY['yoga', 'philosophy', 'introduction']
      )
      ON CONFLICT (id) DO NOTHING
    `
    console.log('✅ Created test vector for RAG')
  } catch (error) {
    console.log('⚠️  Could not create test vector (pgvector may not be enabled yet)')
  }

  console.log('\n🎉 Seed complete!')
  console.log('\n📧 Test accounts:')
  console.log('   - jane@example.com (Enrolled, 3/8 modules)')
  console.log('   - john@example.com (Payment pending, 3-month plan)')
  console.log('   - sarah@example.com (Lead - inquiry stage)')
  console.log('\n🔗 URLs:')
  console.log('   - Dashboard: http://localhost:3000/dashboard')
  console.log('   - CRM: http://localhost:3000/admin/crm')
  console.log('   - Prisma Studio: pnpm db:studio')
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
