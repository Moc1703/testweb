// ============================================
// SERVER ACTIONS: Enrollment Progress
// Next.js Server Actions for Student Portal
// ============================================
//
// Functions:
// - getEnrollments: Fetch student's enrollments with expiry check
// - updateVideoProgress: Mark module as complete at 90% watched
// - getCourseModules: Get modules for a course
//
// These actions run on the server and directly update Prisma
//
// ============================================

'use server'

import { PrismaClient, EnrollmentStatus } from '@prisma/client'
import { auth } from '@/lib/auth' // Assuming NextAuth or similar

const prisma = new PrismaClient()

// ============================================
// TYPES
// ============================================

export interface CourseModule {
  id: string
  title: string
  description: string
  videoId: string
  duration: number
  completed: boolean
  order: number
}

export interface Course {
  id: string
  name: string
  sku: string
  description: string
  thumbnail: string
  modules: CourseModule[]
}

export interface Enrollment {
  id: string
  enrolledAt: string
  expiresAt: string
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'EXPIRED'
  progress: number
  modulesCompleted: number
  totalModules: number
  lastProgressAt: string
  course: Course
}

export interface StudentProgress {
  enrollmentId: string
  moduleId: string
  watchedSeconds: number
  totalSeconds: number
  completed: boolean
}

// ============================================
// GET ENROLLMENTS
// Fetch student's active enrollments with expiry check
// ============================================

export async function getEnrollments() {
  // Get authenticated user
  const session = await auth()
  if (!session?.user?.email) {
    return { enrollments: [], error: 'Not authenticated' }
  }

  try {
    // Fetch student by email
    const student = await prisma.student.findUnique({
      where: { email: session.user.email },
      include: {
        enrollments: {
          where: {
            status: {
              in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.PAUSED],
            },
          },
          include: {
            course: {
              include: {
                _count: {
                  select: {
                    // In production, you'd have a CourseModule table
                    // For now, we'll use mock data or a related table
                  },
                },
              },
            },
          },
          orderBy: {
            enrolledAt: 'desc',
          },
        },
      },
    })

    if (!student) {
      return { enrollments: [], error: 'Student not found' }
    }

    // Check for expired enrollments and update status
    const now = new Date()
    const enrollmentsWithExpiryCheck = await Promise.all(
      student.enrollments.map(async (enrollment) => {
        // Check if expired
        if (enrollment.status === EnrollmentStatus.ACTIVE && new Date(enrollment.expiresAt) < now) {
          // Update to expired
          const updated = await prisma.enrollment.update({
            where: { id: enrollment.id },
            data: { status: EnrollmentStatus.EXPIRED },
            include: {
              course: true,
            },
          })
          return formatEnrollment(updated)
        }

        return formatEnrollment(enrollment)
      })
    )

    // Get course modules for each enrollment
    const enrollmentsWithModules = await Promise.all(
      enrollmentsWithExpiryCheck.map(async (enrollment) => {
        const modules = await getCourseModules(enrollment.course.id)
        const completedModules = await getCompletedModuleCount(enrollment.id)

        return {
          ...enrollment,
          course: {
            ...enrollment.course,
            modules,
          },
          modulesCompleted: completedModules,
          totalModules: modules.length,
          progress: modules.length > 0 ? Math.round((completedModules / modules.length) * 100) : 0,
        }
      })
    )

    return { enrollments: enrollmentsWithModules }
  } catch (error) {
    console.error('[Server Action] getEnrollments error:', error)
    return { enrollments: [], error: 'Failed to fetch enrollments' }
  }
}

// ============================================
// UPDATE VIDEO PROGRESS
// Mark module as complete when 90% watched
// ============================================

export async function updateVideoProgress(input: {
  enrollmentId: string
  moduleId: string
  progress?: number // 0-100
}) {
  const { enrollmentId, moduleId, progress = 100 } = input

  // Only mark complete at 90%+
  if (progress < 90) {
    return { success: false, message: 'Progress not yet at completion threshold' }
  }

  try {
    // Check if already completed
    const existing = await prisma.moduleProgress.findUnique({
      where: {
        enrollmentId_moduleId: {
          enrollmentId,
          moduleId,
        },
      },
    })

    if (existing?.completed) {
      return { success: true, message: 'Already completed', skipped: true }
    }

    // Upsert progress record
    await prisma.moduleProgress.upsert({
      where: {
        enrollmentId_moduleId: {
          enrollmentId,
          moduleId,
        },
      },
      update: {
        completed: true,
        completedAt: new Date(),
        progress: 100,
      },
      create: {
        enrollmentId,
        moduleId,
        completed: true,
        completedAt: new Date(),
        progress: 100,
      },
    })

    // Update enrollment progress summary
    await updateEnrollmentProgress(enrollmentId)

    return { success: true, message: 'Module marked complete' }
  } catch (error) {
    console.error('[Server Action] updateVideoProgress error:', error)
    return { success: false, error: 'Failed to update progress' }
  }
}

// ============================================
// GET COURSE MODULES
// Fetch all modules for a course
// ============================================

export async function getCourseModules(courseId: string): Promise<CourseModule[]> {
  try {
    // In production, you'd have a CourseModule table
    // For now, returning mock data structure
    // This would be: await prisma.courseModule.findMany({ where: { courseId } })

    const mockModules: CourseModule[] = [
      {
        id: 'mod-1',
        title: 'Module 1: Foundations of Yoga',
        description: 'Introduction to yoga philosophy and the Eight Limbs',
        videoId: 'intro-to-yoga',
        duration: 1800, // 30 minutes
        completed: false,
        order: 1,
      },
      {
        id: 'mod-2',
        title: 'Module 2: The Yamas and Niyamas',
        description: 'Ethical guidelines for yoga practice',
        videoId: 'yamas-niyamas',
        duration: 2400, // 40 minutes
        completed: false,
        order: 2,
      },
      {
        id: 'mod-3',
        title: 'Module 3: Asana Foundations',
        description: 'Proper alignment in fundamental poses',
        videoId: 'asana-foundations',
        duration: 2700, // 45 minutes
        completed: false,
        order: 3,
      },
      {
        id: 'mod-4',
        title: 'Module 4: Pranayama Techniques',
        description: 'Breath control practices',
        videoId: 'pranayama-basics',
        duration: 2100, // 35 minutes
        completed: false,
        order: 4,
      },
      {
        id: 'mod-5',
        title: 'Module 5: Yoga Anatomy',
        description: 'Understanding the body in yoga practice',
        videoId: 'yoga-anatomy',
        duration: 3000, // 50 minutes
        completed: false,
        order: 5,
      },
      {
        id: 'mod-6',
        title: 'Module 6: Teaching Methodology',
        description: 'How to effectively teach yoga to others',
        videoId: 'teaching-methods',
        duration: 2700, // 45 minutes
        completed: false,
        order: 6,
      },
      {
        id: 'mod-7',
        title: 'Module 7: Sequencing Classes',
        description: 'Creating safe and effective class sequences',
        videoId: 'sequencing',
        duration: 2400, // 40 minutes
        completed: false,
        order: 7,
      },
      {
        id: 'mod-8',
        title: 'Module 8: The Business of Yoga',
        description: 'Building a sustainable yoga career',
        videoId: 'yoga-business',
        duration: 2100, // 35 minutes
        completed: false,
        order: 8,
      },
    ]

    return mockModules
  } catch (error) {
    console.error('[Server Action] getCourseModules error:', error)
    return []
  }
}

// ============================================
// GET COMPLETED MODULE COUNT
// ============================================

async function getCompletedModuleCount(enrollmentId: string): Promise<number> {
  try {
    // In production, count from ModuleProgress table
    // return await prisma.moduleProgress.count({
    //   where: { enrollmentId, completed: true }
    // })

    // For now, return 0
    return 0
  } catch (error) {
    return 0
  }
}

// ============================================
// UPDATE ENROLLMENT PROGRESS SUMMARY
// Recalculates overall enrollment progress
// ============================================

async function updateEnrollmentProgress(enrollmentId: string) {
  try {
    // Count completed modules
    const completedCount = await getCompletedModuleCount(enrollmentId)

    // Get total modules from course
    const enrollment = await prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      include: { course: true },
    })

    if (!enrollment) return

    const totalModules = 12 // Or from course.totalModules
    const progress = Math.round((completedCount / totalModules) * 100)

    // Update enrollment
    await prisma.enrollment.update({
      where: { id: enrollmentId },
      data: {
        modulesCompleted: completedCount,
        lastProgressAt: new Date(),
      },
    })

    // Check if course is complete
    if (completedCount >= totalModules) {
      await prisma.enrollment.update({
        where: { id: enrollmentId },
        data: { status: EnrollmentStatus.COMPLETED },
      })
    }
  } catch (error) {
    console.error('[Server Action] updateEnrollmentProgress error:', error)
  }
}

// ============================================
// FORMAT ENROLLMENT
// Helper to format enrollment for client
// ============================================

function formatEnrollment(enrollment: any): Enrollment {
  return {
    id: enrollment.id,
    enrolledAt: enrollment.enrolledAt.toISOString(),
    expiresAt: enrollment.expiresAt.toISOString(),
    status: enrollment.status,
    progress: enrollment.progress || 0,
    modulesCompleted: enrollment.modulesCompleted || 0,
    totalModules: enrollment.totalModules || 12,
    lastProgressAt: enrollment.lastProgressAt?.toISOString() || enrollment.enrolledAt.toISOString(),
    course: {
      id: enrollment.course.id,
      name: enrollment.course.name,
      sku: enrollment.course.sku,
      description: enrollment.course.description || '',
      thumbnail: enrollment.course.thumbnail || '/images/course-default.jpg',
      modules: [],
    },
  }
}

// ============================================
// CHECK EXPIRY STATUS
// Returns whether enrollment is expired
// ============================================

export async function checkExpiryStatus(enrollmentId: string) {
  try {
    const enrollment = await prisma.enrollment.findUnique({
      where: { id: enrollmentId },
    })

    if (!enrollment) {
      return { expired: true, error: 'Enrollment not found' }
    }

    const isExpired = new Date(enrollment.expiresAt) < new Date()

    // Auto-update status if expired but not marked as such
    if (isExpired && enrollment.status === EnrollmentStatus.ACTIVE) {
      await prisma.enrollment.update({
        where: { id: enrollmentId },
        data: { status: EnrollmentStatus.EXPIRED },
      })
    }

    return {
      expired: isExpired,
      expiresAt: enrollment.expiresAt,
      daysRemaining: Math.ceil(
        (new Date(enrollment.expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      ),
    }
  } catch (error) {
    console.error('[Server Action] checkExpiryStatus error:', error)
    return { expired: true, error: 'Failed to check expiry' }
  }
}
