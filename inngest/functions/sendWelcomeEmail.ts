// ============================================
// MESSAGING: Send Welcome Email (Resend)
// ============================================

import { inngest } from '@/lib/inngest/client'
import { Resend } from 'resend'

const resend = new Resend(process.env.RESEND_API_KEY)

/**
 * Send Welcome Email Function
 *
 * Triggered by: enrollStudentWorkflow (Step 6)
 * Template: welcome-ytt-200
 * Provider: Resend
 *
 * SleekFlow SOP Integration:
 * - Email is the primary communication channel
 * - Send immediately after enrollment
 * - Include login credentials and next steps
 */
export const sendWelcomeEmail = inngest.createFunction(
  {
    id: 'send-welcome-email',
    name: 'Send Welcome Email',
    retries: 3,
  },
  {
    event: 'messaging/send-welcome-email',
  },
  async ({ event, step }) => {
    const { studentId, enrollmentId, email, firstName, lastName } = event.data as {
      studentId: string
      enrollmentId: string
      email: string
      firstName?: string
      lastName?: string
    }

    const result = await step.run('send-email-via-resend', async () => {
      try {
        const emailResponse = await resend.emails.send({
          from: 'Akasha Yoga Academy <welcome@akashayoga.com>',
          to: email,
          subject: 'Welcome to Akasha Yoga Academy! 🕉️',
          react: WelcomeEmailTemplate({
            firstName: firstName || 'Yogi',
            lastName: lastName || '',
            loginUrl: 'https://portal.akashayoga.com/login',
            courseName: '200-Hour Yoga Teacher Training',
            expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toLocaleDateString(),
          }),
          headers: {
            'X-Student-Id': studentId,
            'X-Enrollment-Id': enrollmentId,
          },
        })

        return {
          sent: true,
          emailId: emailResponse.id,
          provider: 'resend',
        }
      } catch (error) {
        console.error('[Welcome Email Error]', error)
        throw error // Triggers Inngest retry
      }
    })

    return {
      success: true,
      ...result,
    }
  }
)

/**
 * ============================================
// EMAIL TEMPLATES
// ============================================
 */

interface WelcomeEmailProps {
  firstName: string
  lastName: string
  loginUrl: string
  courseName: string
  expiresAt: string
}

function WelcomeEmailTemplate({
  firstName,
  lastName,
  loginUrl,
  courseName,
  expiresAt,
}: WelcomeEmailProps) {
  return (
    <div
      style={{
        fontFamily: 'system-ui, -apple-system, sans-serif',
        lineHeight: '1.6',
        color: '#333',
        maxWidth: '600px',
        margin: '0 auto',
      }}
    >
      {/* Header */}
      <div
        style={{
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          padding: '40px 20px',
          textAlign: 'center',
          borderRadius: '8px 8px 0 0',
        }}
      >
        <h1 style={{ color: '#fff', margin: 0, fontSize: '28px' }}>
          Namaste, {firstName}!
        </h1>
        <p style={{ color: 'rgba(255,255,255,0.9)', margin: '10px 0 0' }}>
          Welcome to Akasha Yoga Academy
        </p>
      </div>

      {/* Body */}
      <div style={{ padding: '40px 20px', backgroundColor: '#f9f9f9' }}>
        <p style={{ fontSize: '16px', marginBottom: '20px' }}>
          Your enrollment in the <strong>{courseName}</strong> is now active!
        </p>

        <p style={{ fontSize: '16px', marginBottom: '20px' }}>
          We're honored to support your journey into yoga teaching and
          self-discovery. Your access is valid until <strong>{expiresAt}</strong>.
        </p>

        {/* CTA Button */}
        <div style={{ textAlign: 'center', margin: '30px 0' }}>
          <a
            href={loginUrl}
            style={{
              display: 'inline-block',
              padding: '14px 32px',
              background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
              color: '#fff',
              textDecoration: 'none',
              borderRadius: '6px',
              fontWeight: '600',
              fontSize: '16px',
            }}
          >
            Access Student Portal
          </a>
        </div>

        {/* Next Steps */}
        <div style={{ marginTop: '30px', padding: '20px', backgroundColor: '#fff', borderRadius: '8px' }}>
          <h3 style={{ margin: '0 0 15px', color: '#667eea' }}>Your Next Steps:</h3>
          <ol style={{ paddingLeft: '20px', margin: 0 }}>
            <li style={{ marginBottom: '10px' }}>Log in to your student portal</li>
            <li style={{ marginBottom: '10px' }}>Complete your profile setup</li>
            <li style={{ marginBottom: '10px' }}>Join our private WhatsApp community</li>
            <li style={{ marginBottom: '10px' }}>Start Module 1: Foundations of Yoga</li>
          </ol>
        </div>
      </div>

      {/* Footer */}
      <div
        style={{
          padding: '20px',
          textAlign: 'center',
          fontSize: '14px',
          color: '#666',
          backgroundColor: '#f9f9f9',
          borderRadius: '0 0 8px 8px',
        }}
      >
        <p style={{ margin: '0 0 10px' }}>
          Questions? Reply to this email or WhatsApp us at +1 (555) 123-4567
        </p>
        <p style={{ margin: 0 }}>
          <a href="#" style={{ color: '#667eea', textDecoration: 'none' }}>
            Unsubscribe
          </a>{' '}
          |{' '}
          <a href="#" style={{ color: '#667eea', textDecoration: 'none' }}>
            Privacy Policy
          </a>
        </p>
      </div>
    </div>
  )
}
