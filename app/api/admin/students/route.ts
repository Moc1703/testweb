// ============================================
// API: STUDENTS
// Next.js App Router - /api/admin/students
// ============================================
//
// Fetches students with enrollments for CRM Dashboard
//
// GET /api/admin/students
// Query params:
//   - limit: number of results (default: 50)
//   - offset: pagination offset (default: 0)
//   - status: filter by leadStatus
//
// Response:
//   {
//     students: Student[],
//     total: number,
//     limit: number,
//     offset: number
//   }
//
// ============================================

import { NextRequest, NextResponse } from 'next/server'
import { PrismaClient, LeadStatus, ComplianceStatus, EnrollmentStatus } from '@prisma/client'

const prisma = new PrismaClient()

/**
 * GET /api/admin/students
 * Fetch students with their enrollments
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const limit = parseInt(searchParams.get('limit') || '50')
    const offset = parseInt(searchParams.get('offset') || '0')
    const statusFilter = searchParams.get('status') as LeadStatus | null

    // Build where clause
    const where: any = {}
    if (statusFilter && Object.values(LeadStatus).includes(statusFilter)) {
      where.leadStatus = statusFilter
    }

    // Fetch students with enrollments
    const students = await prisma.student.findMany({
      where,
      include: {
        labels: {
          select: {
            id: true,
            name: true,
            color: true,
            category: true,
          },
        },
        enrollments: {
          where: {
            status: {
              in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.PAUSED],
            },
          },
          include: {
            course: {
              select: {
                id: true,
                name: true,
                sku: true,
              },
            },
          },
          orderBy: {
            enrolledAt: 'desc',
          },
        },
        _count: {
          select: {
            payments: true,
            notes: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
      skip: offset,
    })

    // Get total count for pagination
    const total = await prisma.student.count({ where })

    return NextResponse.json({
      students,
      total,
      limit,
      offset,
    })
  } catch (error) {
    console.error('[API Students] Error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch students' },
      { status: 500 }
    )
  }
}

/**
 * POST /api/admin/students
 * Create a new student (manual add)
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { email, firstName, lastName, phoneNumber, leadStatus, labels } = body

    // Validate required fields
    if (!email) {
      return NextResponse.json(
        { error: 'Email is required' },
        { status: 400 }
      )
    }

    // Check if student exists
    const existingStudent = await prisma.student.findUnique({
      where: { email },
    })

    if (existingStudent) {
      return NextResponse.json(
        { error: 'Student with this email already exists', student: existingStudent },
        { status: 409 }
      )
    }

    // Create student
    const student = await prisma.student.create({
      data: {
        email: email.toLowerCase().trim(),
        firstName: firstName?.trim(),
        lastName: lastName?.trim(),
        phoneNumber: phoneNumber?.trim(),
        leadStatus: leadStatus || LeadStatus.INQUIRY,
        complianceStatus: ComplianceStatus.PENDING,
        labels: labels
          ? {
              connect: labels.map((id: string) => ({ id })),
            }
          : undefined,
      },
      include: {
        labels: true,
      },
    })

    return NextResponse.json({ student }, { status: 201 })
  } catch (error) {
    console.error('[API Students] Error creating student:', error)
    return NextResponse.json(
      { error: 'Failed to create student' },
      { status: 500 }
    )
  }
}

/**
 * PATCH /api/admin/students/:id
 * Update a student
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params
    const body = await request.json()

    // Update student
    const student = await prisma.student.update({
      where: { id },
      data: {
        ...body,
        updatedAt: new Date(),
      },
      include: {
        labels: true,
        enrollments: {
          include: {
            course: true,
          },
        },
      },
    })

    return NextResponse.json({ student })
  } catch (error) {
    console.error('[API Students] Error updating student:', error)
    return NextResponse.json(
      { error: 'Failed to update student' },
      { status: 500 }
    )
  }
}
