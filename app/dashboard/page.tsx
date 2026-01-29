// ============================================
// STUDENT PORTAL DASHBOARD
// Next.js App Router - /dashboard
// ============================================
//
// Features:
// - Clean, minimalist UI with Tailwind CSS
// - Active courses from Enrollment table
// - Cloudflare Stream video player with progress tracking
// - AI Tutor sidebar ("Ask Akasha")
// - Progress sync with 365-day expiry logic
//
// ============================================

'use client'

import { useState, useEffect, useRef } from 'react'
import { useChat } from 'ai/react'
import AiTutor from '@/components/AiTutor'
import { getEnrollments, updateVideoProgress } from '@/app/actions/enrollment'

// ============================================
// TYPES
// ============================================

interface CourseModule {
  id: string
  title: string
  description: string
  videoId: string // Cloudflare Stream video ID
  duration: number // in seconds
  completed: boolean
  order: number
}

interface Course {
  id: string
  name: string
  sku: string
  description: string
  thumbnail: string
  modules: CourseModule[]
}

interface Enrollment {
  id: string
  enrolledAt: string
  expiresAt: string
  status: 'ACTIVE' | 'PAUSED' | 'COMPLETED' | 'EXPIRED'
  progress: number // 0-100
  modulesCompleted: number
  totalModules: number
  lastProgressAt: string
  course: Course
}

// ============================================
// PAGE COMPONENT
// ============================================

export default function DashboardPage() {
  const [enrollments, setEnrollments] = useState<Enrollment[]>([])
  const [selectedEnrollment, setSelectedEnrollment] = useState<Enrollment | null>(null)
  const [selectedModule, setSelectedModule] = useState<CourseModule | null>(null)
  const [loading, setLoading] = useState(true)
  const [aiTutorOpen, setAiTutorOpen] = useState(true)
  const [videoProgress, setVideoProgress] = useState<Record<string, number>>({})

  // Fetch enrollments on mount
  useEffect(() => {
    fetchEnrollments()
  }, [])

  // Check for expired enrollments
  useEffect(() => {
    const interval = setInterval(() => {
      enrollments.forEach((enrollment) => {
        if (enrollment.status === 'ACTIVE' && new Date(enrollment.expiresAt) < new Date()) {
          // Mark as expired
          handleExpiredEnrollment(enrollment.id)
        }
      })
    }, 60000) // Check every minute

    return () => clearInterval(interval)
  }, [enrollments])

  async function fetchEnrollments() {
    setLoading(true)
    try {
      const data = await getEnrollments()
      setEnrollments(data.enrollments || [])

      // Auto-select first active enrollment
      const firstActive = data.enrollments?.find((e: Enrollment) => e.status === 'ACTIVE')
      if (firstActive) {
        setSelectedEnrollment(firstActive)
        if (firstActive.course.modules.length > 0) {
          setSelectedModule(firstActive.course.modules[0])
        }
      }
    } catch (error) {
      console.error('Error fetching enrollments:', error)
    } finally {
      setLoading(false)
    }
  }

  async function handleExpiredEnrollment(enrollmentId: string) {
    setEnrollments((prev) =>
      prev.map((e) =>
        e.id === enrollmentId ? { ...e, status: 'EXPIRED' as const } : e
      )
    )
  }

  async function handleVideoProgress(moduleId: string, progress: number) {
    setVideoProgress((prev) => ({ ...prev, [moduleId]: progress }))

    // Mark as complete if 90% watched
    if (progress >= 90) {
      await updateVideoProgress({
        enrollmentId: selectedEnrollment!.id,
        moduleId,
      })

      // Update local state
      if (selectedEnrollment) {
        setEnrollments((prev) =>
          prev.map((e) =>
            e.id === selectedEnrollment.id
              ? {
                  ...e,
                  modulesCompleted: e.modulesCompleted + 1,
                  progress: Math.round(((e.modulesCompleted + 1) / e.totalModules) * 100),
                }
              : e
          )
        )

        // Mark module as completed
        if (selectedModule?.id === moduleId) {
          setSelectedModule((prev) => prev ? { ...prev, completed: true } : null)
        }
      }
    }
  }

  // Calculate days remaining
  const getDaysRemaining = (expiresAt: string) => {
    const expiry = new Date(expiresAt)
    const now = new Date()
    const diff = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
    return diff
  }

  const isExpired = selectedEnrollment
    ? new Date(selectedEnrollment.expiresAt) < new Date()
    : false

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-purple-600 to-indigo-600 flex items-center justify-center">
                <span className="text-white text-xl">🕉️</span>
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Akasha Yoga Academy</h1>
                <p className="text-xs text-gray-500">Student Portal</p>
              </div>
            </div>

            {/* Days Remaining Badge */}
            {selectedEnrollment && selectedEnrollment.status === 'ACTIVE' && (
              <div className="flex items-center gap-2">
                <span className="text-sm text-gray-600">
                  {getDaysRemaining(selectedEnrollment.expiresAt)} days remaining
                </span>
                <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-purple-600 transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        (getDaysRemaining(selectedEnrollment.expiresAt) / 365) * 100
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* User Menu */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => setAiTutorOpen(!aiTutorOpen)}
                className={`p-2 rounded-lg transition ${
                  aiTutorOpen
                    ? 'bg-purple-100 text-purple-700'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
                title="Ask Akasha AI"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                  />
                </svg>
              </button>
              <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 text-sm font-medium">
                JS
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Main Content */}
        <main className={`flex-1 transition-all ${aiTutorOpen ? 'mr-96' : ''}`}>
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading your courses...</div>
          ) : enrollments.length === 0 ? (
            <div className="p-8 text-center">
              <div className="text-6xl mb-4">🕉️</div>
              <h2 className="text-xl font-semibold text-gray-900 mb-2">No Active Enrollments</h2>
              <p className="text-gray-500">Contact us to enroll in a course.</p>
            </div>
          ) : (
            <>
              {/* Course Selector */}
              {enrollments.length > 1 && (
                <div className="bg-white border-b border-gray-200 p-4">
                  <div className="max-w-4xl mx-auto flex gap-2">
                    {enrollments.map((enrollment) => (
                      <button
                        key={enrollment.id}
                        onClick={() => {
                          setSelectedEnrollment(enrollment)
                          if (enrollment.course.modules.length > 0) {
                            setSelectedModule(enrollment.course.modules[0])
                          }
                        }}
                        className={`px-4 py-2 rounded-lg transition ${
                          selectedEnrollment?.id === enrollment.id
                            ? 'bg-purple-600 text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {enrollment.course.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Course Content */}
              {selectedEnrollment && (
                <>
                  {/* Expired Overlay */}
                  {isExpired && selectedEnrollment.status === 'EXPIRED' && (
                    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50">
                      <div className="bg-white rounded-2xl p-8 max-w-md text-center">
                        <div className="text-6xl mb-4">⏰</div>
                        <h2 className="text-2xl font-bold text-gray-900 mb-2">
                          Access Expired
                        </h2>
                        <p className="text-gray-500 mb-6">
                          Your enrollment expired on{' '}
                          {new Date(selectedEnrollment.expiresAt).toLocaleDateString()}
                        </p>
                        <a
                          href="https://akashayoga.com/renew"
                          className="inline-block px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition"
                        >
                          Renew Enrollment
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Course Header */}
                  <div className="bg-gradient-to-br from-purple-600 to-indigo-600 text-white p-8">
                    <div className="max-w-4xl mx-auto">
                      <h2 className="text-2xl font-bold mb-2">
                        {selectedEnrollment.course.name}
                      </h2>
                      <p className="text-purple-100 mb-4">
                        {selectedEnrollment.course.description}
                      </p>

                      {/* Progress Bar */}
                      <div className="flex items-center gap-4">
                        <div className="flex-1 h-2 bg-white/20 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-white transition-all"
                            style={{ width: `${selectedEnrollment.progress}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium">
                          {selectedEnrollment.progress}% Complete
                        </span>
                      </div>

                      <div className="flex items-center gap-6 mt-4 text-sm text-purple-100">
                        <span>
                          {selectedEnrollment.modulesCompleted} of {selectedEnrollment.totalModules}{' '}
                          modules completed
                        </span>
                        <span>
                          Expires: {new Date(selectedEnrollment.expiresAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Video Player & Modules */}
                  <div className="max-w-6xl mx-auto p-6">
                    <div className="flex gap-6">
                      {/* Video Player */}
                      <div className="flex-1">
                        {selectedModule ? (
                          <VideoPlayer
                            module={selectedModule}
                            onProgress={(progress) =>
                              handleVideoProgress(selectedModule.id, progress)
                            }
                            savedProgress={videoProgress[selectedModule.id] || 0}
                          />
                        ) : (
                          <div className="bg-gray-100 rounded-xl p-8 text-center text-gray-500">
                            Select a module to begin
                          </div>
                        )}
                      </div>

                      {/* Module List */}
                      <div className="w-80">
                        <ModuleList
                          modules={selectedEnrollment.course.modules}
                          selectedModule={selectedModule}
                          onSelectModule={setSelectedModule}
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </main>

        {/* AI Tutor Sidebar */}
        {aiTutorOpen && (
          <aside className="fixed right-0 top-16 h-[calc(100vh-4rem)] w-96 bg-white border-l border-gray-200 shadow-lg">
            <AiTutor
              enrollmentId={selectedEnrollment?.id}
              courseId={selectedEnrollment?.course.id}
              currentModule={selectedModule}
            />
          </aside>
        )}
      </div>
    </div>
  )
}

// ============================================
// VIDEO PLAYER COMPONENT
// Cloudflare Stream Integration
// ============================================

function VideoPlayer({
  module,
  onProgress,
  savedProgress,
}: {
  module: CourseModule
  onProgress: (progress: number) => void
  savedProgress: number
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [hasTracked, setHasTracked] = useState(false)

  // Restore saved progress
  useEffect(() => {
    if (videoRef.current && savedProgress > 0) {
      const duration = videoRef.current.duration
      if (duration) {
        videoRef.current.currentTime = (savedProgress / 100) * duration
      }
    }
  }, [savedProgress])

  // Track progress
  const handleTimeUpdate = () => {
    if (!videoRef.current) return

    const { currentTime, duration } = videoRef.current
    const progress = Math.round((currentTime / duration) * 100)

    // Mark as complete at 90%
    if (progress >= 90 && !hasTracked) {
      setHasTracked(true)
      onProgress(100)
    }
  }

  // Cloudflare Stream URL format
  const streamUrl = `https://customer-${process.env.NEXT_PUBLIC_CLOUDFLARE_CUSTOMER_ID}.cloudflarestream.com/${module.videoId}/manifest/video.m3u8`

  return (
    <div className="bg-black rounded-xl overflow-hidden shadow-lg">
      {/* Video Player */}
      <video
        ref={videoRef}
        className="w-full aspect-video"
        controls
        controlsList="nodownload"
        onTimeUpdate={handleTimeUpdate}
        preload="metadata"
      >
        <source src={streamUrl} type="application/x-mpegURL" />
        Your browser does not support video playback.
      </video>

      {/* Video Info */}
      <div className="bg-white p-4 rounded-b-xl">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-semibold text-gray-900">{module.title}</h3>
            <p className="text-sm text-gray-500 mt-1">{module.description}</p>
          </div>
          {module.completed && (
            <span className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium">
              ✓ Complete
            </span>
          )}
        </div>

        {/* Progress Indicator */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-sm text-gray-500 mb-1">
            <span>Progress</span>
            <span>{savedProgress}%</span>
          </div>
          <div className="h-1 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-purple-600 transition-all"
              style={{ width: `${savedProgress}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

// ============================================
// MODULE LIST COMPONENT
// ============================================

function ModuleList({
  modules,
  selectedModule,
  onSelectModule,
}: {
  modules: CourseModule[]
  selectedModule: CourseModule | null
  onSelectModule: (module: CourseModule) => void
}) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <div className="p-4 border-b border-gray-200">
        <h3 className="font-semibold text-gray-900">Course Modules</h3>
        <p className="text-sm text-gray-500 mt-1">
          {modules.filter((m) => m.completed).length} of {modules.length} completed
        </p>
      </div>

      <div className="divide-y divide-gray-100 max-h-[600px] overflow-y-auto">
        {modules.map((module) => (
          <button
            key={module.id}
            onClick={() => onSelectModule(module)}
            className={`w-full p-4 text-left hover:bg-gray-50 transition ${
              selectedModule?.id === module.id ? 'bg-purple-50' : ''
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                  module.completed
                    ? 'border-green-500 bg-green-500'
                    : selectedModule?.id === module.id
                      ? 'border-purple-500'
                      : 'border-gray-300'
                }`}
              >
                {module.completed && (
                  <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <p
                  className={`text-sm font-medium ${
                    selectedModule?.id === module.id ? 'text-purple-700' : 'text-gray-900'
                  }`}
                >
                  {module.order}. {module.title}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  {Math.floor(module.duration / 60)} minutes
                </p>
              </div>

              {module.completed && (
                <span className="text-green-500 text-xs font-medium">Complete</span>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
