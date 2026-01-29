// ============================================
// MAIL SERVICE - Resend Integration
// Replaces: Mailchimp
// ============================================
//
// Features:
// 1. Send emails via Resend API
// 2. Track opens/clicks via Resend analytics
// 3. Schedule follow-ups for non-openers (2 days)
// 4. Generate plain-text versions (SOP compliant)
// 5. Handle unsubscribe tokens
//
// SOP Requirements:
// - Plain text version always included
// - Google Form unsubscribe link
// - Font size 20 in footer
// - Gray social icons
//
// ============================================

import { Resend } from 'resend'
import { renderAsync } from '@react-email/components'
import {
  AkashaMasterTemplate,
  WelcomeEmail,
  PaymentReminderEmail,
  ExpirationWarningEmail,
  generatePlainTextFromHtml,
} from '@/emails/AkashaMasterTemplate'
import { inngest } from '@/lib/inngest/client'

// ============================================
// CONFIGURATION
// ============================================

const resend = new Resend(process.env.RESEND_API_KEY || '')

const FROM_EMAIL = 'Akasha Yoga Academy <welcome@akashayoga.com>'
const REPLY_TO_EMAIL = 'support@akashayoga.com'

// Email categories for analytics
export enum EmailCategory {
  TRANSACTIONAL = 'transactional', // Enrollment, payments
  MARKETING = 'marketing', // Newsletters, promos
  EDUCATIONAL = 'educational', // Course content
  REMINDER = 'reminder', // Payment, expiration
}

// Email type definitions
export interface EmailRecipient {
  email: string
  firstName?: string
  lastName?: string
  unsubscribeToken?: string
}

export interface EmailSendOptions {
  category?: EmailCategory
  tags?: Array<{ name: string; value: string }>
  scheduledAt?: Date // For delayed sending
  replyTo?: string
}

// ============================================
// CORE EMAIL FUNCTIONS
// ============================================

/**
 * Send an email using the Akasha Master Template
 * Handles HTML rendering + plain text generation
 */
export async function sendAkashaEmail<T extends object>({
  to,
  subject,
  previewText,
  template,
  templateProps,
  options = {},
}: {
  to: EmailRecipient | EmailRecipient[]
  subject: string
  previewText: string
  template: (props: T) => Promise<React.ReactElement>
  templateProps: T
  options?: EmailSendOptions
}) {
  try {
    // Normalize recipients
    const recipients = Array.isArray(to) ? to : [to]
    const recipientEmails = recipients.map((r) => r.email)
    const primaryRecipient = recipients[0]

    // Render email with Master Template
    const emailElement = await template({
      ...templateProps,
      recipientEmail: primaryRecipient.email,
      recipientName: primaryRecipient.firstName || primaryRecipient.email.split('@')[0],
      unsubscribeToken: primaryRecipient.unsubscribeToken,
    } as T)

    const html = await renderAsync(emailElement)

    // Generate plain text version (SOP requirement)
    const text = generatePlainTextFromHtml(html)

    // Build tags for analytics
    const tags = [
      { name: 'category', value: options.category || EmailCategory.TRANSACTIONAL },
      ...(options.tags || []),
    ]

    // Send via Resend
    const response = await resend.emails.send({
      from: FROM_EMAIL,
      to: recipientEmails,
      replyTo: options.replyTo || REPLY_TO_EMAIL,
      subject,
      html,
      text, // Plain text version (SOP compliant)
      tags,
      scheduledAt: options.scheduledAt?.toISOString(),
    })

    // Log for debugging
    console.log(`[EmailService] Sent to ${recipientEmails.join(', ')}: ${subject}`)

    return {
      success: true,
      messageId: response.id,
      recipients: recipientEmails,
    }
  } catch (error) {
    console.error('[EmailService] Failed to send email:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    }
  }
}

// ============================================
// PRE-BUILT EMAIL SENDERS
// Convenience functions for common emails
// ============================================

/**
 * Send Welcome Email
 * Triggered after enrollment
 */
export async function sendWelcomeEmail(
  recipient: EmailRecipient,
  props: {
    loginUrl: string
    expiresAt: string
  }
) {
  return sendAkashaEmail({
    to: recipient,
    subject: 'Welcome to Akasha Yoga Academy! 🕉️',
    previewText: 'Welcome to Akasha Yoga Academy! Your enrollment is confirmed.',
    template: WelcomeEmail,
    templateProps: {
      recipientEmail: recipient.email,
      recipientName: recipient.firstName,
      ...props,
    },
    options: {
      category: EmailCategory.TRANSACTIONAL,
      tags: [
        { name: 'type', value: 'welcome' },
        { name: 'trigger', value: 'enrollment' },
      ],
    },
  })
}

/**
 * Send Payment Reminder
 * For 3-month payment plans
 */
export async function sendPaymentReminder(
  recipient: EmailRecipient,
  props: {
    amount: number
    dueDate: string
    cycleNumber: number
    paymentUrl: string
  }
) {
  // Different subject lines for different cycles
  const subjects = [
    'Your first payment is due',
    'Second payment reminder',
    'Final payment for your YTT enrollment',
  ]

  const subject = subjects[Math.min(props.cycleNumber - 1, 2)]

  return sendAkashaEmail({
    to: recipient,
    subject,
    previewText: `Payment of $${props.amount} due ${props.dueDate}`,
    template: PaymentReminderEmail,
    templateProps: {
      recipientEmail: recipient.email,
      recipientName: recipient.firstName,
      ...props,
    },
    options: {
      category: EmailCategory.REMINDER,
      tags: [
        { name: 'type', value: 'payment_reminder' },
        { name: 'cycle', value: props.cycleNumber.toString() },
      ],
    },
  })
}

/**
 * Send Expiration Warning
 * 15 days before enrollment expires
 */
export async function sendExpirationWarning(
  recipient: EmailRecipient,
  props: {
    daysRemaining: number
    renewalUrl: string
  }
) {
  return sendAkashaEmail({
    to: recipient,
    subject: `Your enrollment expires in ${props.daysRemaining} days`,
    previewText: `Your enrollment expires in ${props.daysRemaining} days`,
    template: ExpirationWarningEmail,
    templateProps: {
      recipientEmail: recipient.email,
      recipientName: recipient.firstName,
      ...props,
    },
    options: {
      category: EmailCategory.REMINDER,
      tags: [
        { name: 'type', value: 'expiration_warning' },
        { name: 'days_remaining', value: props.daysRemaining.toString() },
      ],
    },
  })
}

// ============================================
// FOLLOW-UP LOGIC FOR NON-OPENERS
// Using Inngest's step.sleep for delayed execution
// ============================================

/**
 * Schedule a follow-up email for non-openers
 * Waits 2 days, then checks if email was opened
 *
 * Workflow:
 * 1. Send initial email
 * 2. Sleep for 48 hours
 * 3. Check Resend analytics for opens
 * 4. If not opened, send follow-up with different subject
 */
export async function scheduleFollowUpForNonOpeners({
  recipient,
  originalSubject,
  originalEmailId,
  followUpSubject,
  followUpPreview,
  template,
  templateProps,
}: {
  recipient: EmailRecipient
  originalSubject: string
  originalEmailId: string
  followUpSubject: string
  followUpPreview: string
  template: (props: any) => Promise<React.ReactElement>
  templateProps: any
}) {
  // Trigger Inngest workflow for follow-up
  await inngest.send({
    name: 'email/schedule-followup',
    data: {
      recipient,
      originalSubject,
      originalEmailId,
      followUpSubject,
      followUpPreview,
      template,
      templateProps,
    },
  })
}

/**
 * Inngest Workflow: Follow-up for Non-Openers
 * Waits 2 days, checks opens, sends follow-up if needed
 *
 * Add this to your inngest/functions directory
 */
export const followUpNonOpenersWorkflow = {
  id: 'follow-up-non-openers',
  name: 'Follow-up Non-Openers (2 Days)',
  retries: 2,
}

export async function runFollowUpWorkflow({
  event,
  step,
}: {
  event: { data: any }
  step: any
}) {
  const { recipient, originalSubject, originalEmailId, followUpSubject, followUpPreview } = event.data

  // ============================================================
  // STEP 1: Wait 2 days (48 hours)
  // ============================================================
  await step.sleep('wait-two-days', '2d')

  // ============================================================
  // STEP 2: Check if email was opened via Resend API
  // ============================================================
  const emailData = await step.run('check-email-opens', async () => {
    try {
      // Get email stats from Resend
      const response = await fetch(`https://api.resend.com/emails/${originalEmailId}`, {
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        },
      })

      const data = await response.json()
      return {
        opened: (data.opened_count || 0) > 0,
        clicked: (data.clicked_count || 0) > 0,
        stats: data,
      }
    } catch (error) {
      console.error('[Follow-up] Failed to check email stats:', error)
      // On error, assume not opened to be safe
      return { opened: false, clicked: false }
    }
  })

  // ============================================================
  // STEP 3: Send follow-up if not opened
  // ============================================================
  const result = await step.run('send-followup-if-unopened', async () => {
    if (emailData.opened) {
      console.log(`[Follow-up] Email opened, skipping follow-up to ${recipient.email}`)
      return { sent: false, reason: 'email_was_opened' }
    }

    // Send follow-up with different subject line
    const followUpResult = await sendAkashaEmail({
      to: recipient,
      subject: followUpSubject,
      previewText: followUpPreview,
      template: event.data.template,
      templateProps: {
        ...event.data.templateProps,
        isFollowUp: true, // Add flag to template if needed
      },
      options: {
        tags: [
          { name: 'type', value: 'followup' },
          { name: 'original_email', value: originalEmailId },
        ],
      },
    })

    console.log(`[Follow-up] Sent to ${recipient.email}`)

    return { sent: true, ...followUpResult }
  })

  return {
    success: true,
    wasOpened: emailData.opened,
    followUpSent: result.sent,
  }
}

// ============================================
// BATCH EMAIL OPERATIONS
// For sending to multiple recipients
// ============================================

/**
 * Send batch emails (e.g., newsletter, announcements)
 * Resend handles batching automatically
 */
export async function sendBatchEmails({
  recipients,
  subject,
  previewText,
  template,
  templateProps,
  options,
}: {
  recipients: EmailRecipient[]
  subject: string
  previewText: string
  template: (props: any) => Promise<React.ReactElement>
  templateProps?: any
  options?: EmailSendOptions
}) {
  const results = []

  // Process in batches of 50 (Resend limit)
  const batchSize = 50
  for (let i = 0; i < recipients.length; i += batchSize) {
    const batch = recipients.slice(i, i + batchSize)

    for (const recipient of batch) {
      const result = await sendAkashaEmail({
        to: recipient,
        subject,
        previewText,
        template,
        templateProps: {
          ...templateProps,
          recipientEmail: recipient.email,
          recipientName: recipient.firstName,
          unsubscribeToken: recipient.unsubscribeToken,
        },
        options,
      })
      results.push({ recipient: recipient.email, result })

      // Small delay to respect rate limits
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }

  return {
    total: recipients.length,
    sent: results.filter((r) => r.result.success).length,
    failed: results.filter((r) => !r.result.success).length,
    results,
  }
}

// ============================================
// EMAIL ANALYTICS
// Get stats from Resend
// ============================================

/**
 * Get email statistics from Resend
 */
export async function getEmailStats(emailId: string) {
  try {
    const response = await fetch(`https://api.resend.com/emails/${emailId}`, {
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      },
    })

    if (!response.ok) {
      throw new Error(`Resend API error: ${response.statusText}`)
    }

    return await response.json()
  } catch (error) {
    console.error('[EmailService] Failed to get stats:', error)
    return null
  }
}

/**
 * Get recent email activity for a recipient
 */
export async function getRecipientActivity(email: string, limit = 10) {
  try {
    const response = await fetch(
      `https://api.resend.com/emails?to=${email}&limit=${limit}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        },
      }
    )

    if (!response.ok) {
      throw new Error(`Resend API error: ${response.statusText}`)
    }

    return await response.json()
  } catch (error) {
    console.error('[EmailService] Failed to get activity:', error)
    return null
  }
}

// ============================================
// UNSUBSCRIBE TOKEN HANDLING
// For personalized unsubscribe links
// ============================================

/**
 * Generate an unsubscribe token for a student
 * In production, store this in the database
 */
export function generateUnsubscribeToken(studentId: string): string {
  const timestamp = Date.now()
  const data = `${studentId}:${timestamp}`
  return Buffer.from(data).toString('base64')
}

/**
 * Validate an unsubscribe token
 */
export function validateUnsubscribeToken(token: string): { valid: boolean; studentId?: string } {
  try {
    const data = Buffer.from(token, 'base64').toString('utf-8')
    const [studentId, timestamp] = data.split(':')

    // Check if token is not too old (30 days)
    const tokenAge = Date.now() - parseInt(timestamp)
    if (tokenAge > 30 * 24 * 60 * 60 * 1000) {
      return { valid: false }
    }

    return { valid: true, studentId }
  } catch {
    return { valid: false }
  }
}

// ============================================
// HELPER: Different Subject Lines for Follow-ups
// A/B test variations to improve open rates
// ============================================

export const FOLLOW_UP_SUBJECT_LINES = {
  welcome: {
    original: 'Welcome to Akasha Yoga Academy! 🕉️',
    followup1: 'Did you see this, {firstName}?',
    followup2: 'Your yoga journey starts now',
    followup3: 'Last call: Your YTT enrollment is waiting',
  },
  payment: {
    original: 'Payment due for your YTT enrollment',
    followup1: 'Quick reminder about your payment',
    followup2: 'Action needed: Payment due tomorrow',
    followup3: 'URGENT: Payment overdue',
  },
  expiration: {
    original: 'Your enrollment expires soon',
    followup1: "Don't lose your progress!",
    followup2: 'Last chance to renew your enrollment',
    followup3: 'Your access expires tomorrow',
  },
}
