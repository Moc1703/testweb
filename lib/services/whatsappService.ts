// ============================================
// WHATSAPP SERVICE - Twilio / Cloud API Integration
// Replaces: SleekFlow
// ============================================
//
// Features:
// 1. Send WhatsApp messages via Twilio
// 2. Use pre-approved templates (Meta requirement)
// 3. Naming convention: lowercase and underscores only
// 4. Categorized as 'utility' to prevent rejection
// 5. Handle rate limiting and retries
//
// SOP Requirements (from SleekFlow):
// - Template names must be: lowercase with underscores
// - Category: 'utility' (not 'marketing')
// - Pre-approve all templates with Meta
// - Include opt-out language in marketing messages
//
// Template Naming Convention:
// - new_after_call (send after initial consultation)
// - payment_reminder (payment due notification)
// - enrollment_welcome (welcome new student)
// - class_reminder (upcoming class notification)
// - support_reply (response to support inquiry)
//
// ============================================

import { inngest } from '@/lib/inngest/client'

// ============================================
// CONFIGURATION
// ============================================

const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID || ''
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN || ''
const TWILIO_WHATSAPP_FROM = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886'

// WhatsApp Business API (alternative to Twilio)
const WHATSAPP_BUSINESS_API_URL = 'https://graph.facebook.com/v18.0'
const WHATSAPP_BUSINESS_ACCOUNT_ID = process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || ''
const WHATSAPP_ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN || ''

// ============================================
// TEMPLATE DEFINITIONS
// Naming: lowercase and underscores only
// Category: utility
// ============================================

/**
 * WhatsApp Template Registry
 * All templates must be pre-approved with Meta
 * Format: https://business.facebook.com/wa/manage/message-templates/
 */
export const WHATSAPP_TEMPLATES = {
  // ============================================
  // ENROLLMENT TEMPLATES
  // ============================================

  /**
   * enrollment_welcome
   * Sent after successful enrollment
   * Category: utility
   */
  enrollment_welcome: {
    name: 'enrollment_welcome',
    category: 'utility',
    components: [
      {
        type: 'body',
        text: 'Namaste {{1}}! Welcome to Akasha Yoga Academy. Your enrollment in {{2}} is confirmed. Access your portal here: {{3}} Reply HELP for support.',
      },
    ],
    params: ['firstName', 'courseName', 'portalUrl'],
  },

  /**
   * enrollment_expiring
   * Sent 15 days before expiration
   * Category: utility
   */
  enrollment_expiring: {
    name: 'enrollment_expiring',
    category: 'utility',
    components: [
      {
        type: 'body',
        text: 'Hi {{1}}! Your enrollment expires in {{2}} days. Renew now to keep your access: {{3}} Reply STOP to opt out.',
      },
    ],
    params: ['firstName', 'daysRemaining', 'renewalUrl'],
  },

  // ============================================
  // PAYMENT TEMPLATES
  // ============================================

  /**
   * payment_reminder
   * Sent when payment is due
   * Category: utility
   */
  payment_reminder: {
    name: 'payment_reminder',
    category: 'utility',
    components: [
      {
        type: 'body',
        text: 'Hi {{1}}! Your payment of ${{2}} is due on {{3}}. Complete it here: {{4}} Reply HELP for assistance.',
      },
    ],
    params: ['firstName', 'amount', 'dueDate', 'paymentUrl'],
  },

  /**
   * payment_received
   * Sent after successful payment
   * Category: utility
   */
  payment_received: {
    name: 'payment_received',
    category: 'utility',
    components: [
      {
        type: 'body',
        text: 'Thank you {{1}}! We received your payment of ${{2}}. Your enrollment is active. Reply BALANCE to check remaining balance.',
      },
    ],
    params: ['firstName', 'amount'],
  },

  // ============================================
  // LEAD / CRM TEMPLATES
  // ============================================

  /**
   * new_after_call
   * Sent after initial consultation call
   * Category: utility
   */
  new_after_call: {
    name: 'new_after_call',
    category: 'utility',
    components: [
      {
        type: 'body',
        text: 'Great speaking with you, {{1}}! Here is the summary we discussed: {{2}} Any questions? Just reply here.',
      },
    ],
    params: ['firstName', 'summaryLink'],
  },

  /**
   * consult_scheduled
   * Sent when consultation is booked
   * Category: utility
   */
  consult_scheduled: {
    name: 'consult_scheduled',
    category: 'utility',
    components: [
      {
        type: 'body',
        text: 'Your consultation is scheduled for {{1}} at {{2}}. Join here: {{3}} Reply RESCHEDULE to change.',
      },
    ],
    params: ['date', 'time', 'meetingLink'],
  },

  /**
   * consult_reminder
   * Sent 1 hour before consultation
   * Category: utility
   */
  consult_reminder: {
    name: 'consult_reminder',
    category: 'utility',
    components: [
      {
        type: 'body',
        text: 'Reminder: Your consultation with Akasha Yoga starts in 1 hour at {{1}}. Join here: {{2}}',
      },
    ],
    params: ['time', 'meetingLink'],
  },

  // ============================================
  // SUPPORT TEMPLATES
  // ============================================

  /**
   * support_reply
   * Sent in response to support inquiry
   * Category: utility
   */
  support_reply: {
    name: 'support_reply',
    category: 'utility',
    components: [
      {
        type: 'body',
        text: 'Hi {{1}}! Regarding your inquiry about "{{2}}": {{3}} For more help, reply here or call {{4}}.',
      },
    ],
    params: ['firstName', 'inquiryTopic', 'response', 'supportNumber'],
  },

  /**
   * ticket_closed
   * Sent when support ticket is resolved
   * Category: utility
   */
  ticket_closed: {
    name: 'ticket_closed',
    category: 'utility',
    components: [
      {
        type: 'body',
        text: 'Your support ticket {{1}} has been resolved. If you have more questions, just reply REOPEN. Namaste!',
      },
    ],
    params: ['ticketNumber'],
  },

  // ============================================
  // CLASS / COURSE TEMPLATES
  // ============================================

  /**
   * class_reminder
   * Sent before live class
   * Category: utility
   */
  class_reminder: {
    name: 'class_reminder',
    category: 'utility',
    components: [
      {
        type: 'body',
        text: 'Reminder: {{1}} starts in {{2}} minutes. Join here: {{3}} See you there!',
      },
    ],
    params: ['className', 'minutes', 'joinLink'],
  },

  /**
   * assignment_due
   * Sent when assignment is due soon
   * Category: utility
   */
  assignment_due: {
    name: 'assignment_due',
    category: 'utility',
    components: [
      {
        type: 'body',
        text: 'Hi {{1}}! Your assignment "{{2}}" is due in {{3}} days. Submit here: {{4}}',
      },
    ],
    params: ['firstName', 'assignmentName', 'days', 'submitUrl'],
  },

} as const

// Template names type for type safety
export type WhatsAppTemplateName = keyof typeof WHATSAPP_TEMPLATES

// ============================================
// MESSAGE TYPES
// ============================================

export interface WhatsAppMessage {
  to: string // Phone number with country code, e.g., "+1234567890"
  templateName: WhatsAppTemplateName
  templateParams: Record<string, string | number>
}

export interface WhatsAppResult {
  success: boolean
  messageId?: string
  error?: string
  to: string
}

// ============================================
// CORE WHATSAPP FUNCTIONS
// ============================================

/**
 * Send WhatsApp message via Twilio
 * Pre-approved template required
 */
export async function sendWhatsApp({
  to,
  templateName,
  templateParams,
}: WhatsAppMessage): Promise<WhatsAppResult> {
  try {
    // Normalize phone number
    const normalizedPhone = normalizePhoneNumber(to)
    if (!normalizedPhone) {
      return {
        success: false,
        error: 'Invalid phone number format',
        to,
      }
    }

    // Get template definition
    const template = WHATSAPP_TEMPLATES[templateName]
    if (!template) {
      return {
        success: false,
        error: `Unknown template: ${templateName}`,
        to,
      }
    }

    // Build message body from template
    const messageBody = formatTemplateMessage(template, templateParams)

    // Send via Twilio
    const response = await sendTwilioMessage({
      to: normalizedPhone,
      body: messageBody,
    })

    if (response.error) {
      throw new Error(response.error)
    }

    console.log(`[WhatsAppService] Sent ${templateName} to ${normalizedPhone}`)

    return {
      success: true,
      messageId: response.sid,
      to: normalizedPhone,
    }
  } catch (error) {
    console.error('[WhatsAppService] Failed to send:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      to,
    }
  }
}

/**
 * Send WhatsApp message via Cloud API (Meta)
 * Alternative to Twilio, direct integration
 */
export async function sendWhatsAppViaCloudAPI({
  to,
  templateName,
  templateParams,
}: WhatsAppMessage): Promise<WhatsAppResult> {
  try {
    const normalizedPhone = normalizePhoneNumber(to)
    if (!normalizedPhone) {
      return {
        success: false,
        error: 'Invalid phone number format',
        to,
      }
    }

    const template = WHATSAPP_TEMPLATES[templateName]
    if (!template) {
      return {
        success: false,
        error: `Unknown template: ${templateName}`,
        to,
      }
    }

    // Cloud API requires phone without + prefix
    const phoneWithoutPlus = normalizedPhone.replace('+', '')

    const requestBody = {
      messaging_product: 'whatsapp',
      to: phoneWithoutPlus,
      type: 'template',
      template: {
        name: template.name,
        language: { code: 'en' },
        components: [
          {
            type: 'body',
            parameters: template.params.map((param, index) => ({
              type: 'text',
              text: String(templateParams[param] || `{{${index}}}`),
            })),
          },
        ],
      },
    }

    const response = await fetch(
      `${WHATSAPP_BUSINESS_API_URL}/${WHATSAPP_BUSINESS_ACCOUNT_ID}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      }
    )

    if (!response.ok) {
      const error = await response.json()
      throw new Error(`Cloud API error: ${JSON.stringify(error)}`)
    }

    const data = await response.json()

    console.log(`[WhatsAppService] Sent ${templateName} via Cloud API`)

    return {
      success: true,
      messageId: data.messages?.[0]?.id,
      to: normalizedPhone,
    }
  } catch (error) {
    console.error('[WhatsAppService] Cloud API failed:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      to,
    }
  }
}

// ============================================
// PRE-BUILT WHATSAPP SENDERS
// Convenience functions for common messages
// ============================================

/**
 * Send enrollment welcome message
 */
export async function sendEnrollmentWelcome({
  to,
  firstName,
  courseName = 'YTT-200',
  portalUrl = 'https://portal.akashayoga.com',
}: {
  to: string
  firstName: string
  courseName?: string
  portalUrl?: string
}) {
  return sendWhatsApp({
    to,
    templateName: 'enrollment_welcome',
    templateParams: {
      firstName,
      courseName,
      portalUrl,
    },
  })
}

/**
 * Send payment reminder
 */
export async function sendPaymentReminder({
  to,
  firstName,
  amount,
  dueDate,
  paymentUrl,
}: {
  to: string
  firstName: string
  amount: number
  dueDate: string
  paymentUrl: string
}) {
  return sendWhatsApp({
    to,
    templateName: 'payment_reminder',
    templateParams: {
      firstName,
      amount,
      dueDate,
      paymentUrl,
    },
  })
}

/**
 * Send message after consultation call
 */
export async function sendAfterCallMessage({
  to,
  firstName,
  summaryLink,
}: {
  to: string
  firstName: string
  summaryLink: string
}) {
  return sendWhatsApp({
    to,
    templateName: 'new_after_call',
    templateParams: {
      firstName,
      summaryLink,
    },
  })
}

/**
 * Send class reminder
 */
export async function sendClassReminder({
  to,
  className,
  minutes,
  joinLink,
}: {
  to: string
  className: string
  minutes: number
  joinLink: string
}) {
  return sendWhatsApp({
    to,
    templateName: 'class_reminder',
    templateParams: {
      className,
      minutes,
      joinLink,
    },
  })
}

// ============================================
// BATCH WHATSAPP MESSAGES
// For sending to multiple recipients
// ============================================

/**
 * Send batch WhatsApp messages
 * Processes with rate limiting (1 message per second)
 */
export async function sendBatchWhatsApp(messages: WhatsAppMessage[]): Promise<WhatsAppResult[]> {
  const results: WhatsAppResult[] = []

  for (const message of messages) {
    const result = await sendWhatsApp(message)
    results.push(result)

    // Rate limiting: wait 1 second between messages
    await new Promise((resolve) => setTimeout(resolve, 1000))
  }

  return results
}

// ============================================
// TWILIO HELPER FUNCTIONS
// ============================================

interface TwilioMessageParams {
  to: string
  body: string
}

async function sendTwilioMessage({
  to,
  body,
}: TwilioMessageParams): Promise<{ sid?: string; error?: string }> {
  try {
    const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`

    const formData = new URLSearchParams({
      To: `whatsapp:${to}`,
      From: TWILIO_WHATSAPP_FROM,
      Body: body,
    })

    const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64')

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`Twilio error: ${errorText}`)
    }

    const data = await response.json()
    return { sid: data.sid }
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : 'Twilio error',
    }
  }
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Normalize phone number
 * Ensures proper format with country code
 */
function normalizePhoneNumber(phone: string): string | null {
  // Remove all non-numeric characters
  const cleaned = phone.replace(/\D/g, '')

  // Check if valid length (10-15 digits)
  if (cleaned.length < 10 || cleaned.length > 15) {
    return null
  }

  // Add + if not present
  return cleaned.startsWith('+') ? `+${cleaned.substring(1)}` : `+${cleaned}`
}

/**
 * Format template message with parameters
 * Replaces {{param}} with actual values
 */
function formatTemplateMessage(
  template: (typeof WHATSAPP_TEMPLATES)[keyof typeof WHATSAPP_TEMPLATES],
  params: Record<string, string | number>
): string {
  const bodyComponent = template.components.find((c) => c.type === 'body')
  if (!bodyComponent) {
    return ''
  }

  let message = bodyComponent.text

  // Replace parameters in order
  template.params.forEach((param, index) => {
    const value = params[param] || `{{${index}}}`
    message = message.replace(`{{${index + 1}}}`, String(value))
  })

  return message
}

// ============================================
// INNGEST WORKFLOW: SCHEDULED WHATSAPP MESSAGES
// For delayed or drip campaigns
// ============================================

/**
 * Schedule a WhatsApp message for later
 * Uses Inngest's sleep functionality
 */
export async function scheduleWhatsApp({
  to,
  templateName,
  templateParams,
  delayMinutes = 0,
}: WhatsAppMessage & { delayMinutes?: number }) {
  await inngest.send({
    name: 'whatsapp/scheduled-send',
    data: {
      to,
      templateName,
      templateParams,
      delayMinutes,
    },
  })
}

/**
 * WhatsApp Drip Campaign Workflow
 * Sends series of messages over time
 */
export const whatsappDripWorkflow = {
  id: 'whatsapp-drip-campaign',
  name: 'WhatsApp Drip Campaign',
  retries: 2,
}

export async function runWhatsAppDrip({
  event,
  step,
}: {
  event: { data: { phoneNumber: string; firstName: string; campaign: string } }
  step: any
}) {
  const { phoneNumber, firstName, campaign } = event.data

  if (campaign === 'new_enrollment') {
    // Day 1: Welcome
    await step.run('send-welcome', async () => {
      return sendEnrollmentWelcome({
        to: phoneNumber,
        firstName,
      })
    })

    // Day 3: Check-in
    await step.sleep('wait-3-days', '3d')
    await step.run('send-checkin', async () => {
      return sendWhatsApp({
        to: phoneNumber,
        templateName: 'support_reply',
        templateParams: {
          firstName,
          inquiryTopic: 'enrollment check-in',
          response: 'How is your first week going? Have you accessed the student portal yet?',
          supportNumber: '+15551234567',
        },
      })
    })

    // Day 7: Module reminder
    await step.sleep('wait-4-more-days', '4d')
    await step.run('send-module-reminder', async () => {
      return sendWhatsApp({
        to: phoneNumber,
        templateName: 'support_reply',
        templateParams: {
          firstName,
          inquiryTopic: 'module progress',
          response: 'Module 1 is waiting for you! Complete it this week to stay on track.',
          supportNumber: '+15551234567',
        },
      })
    })
  }

  return { success: true }
}

// ============================================
// ANALYTICS: TRACK WHATSAPP ENGAGEMENT
// Store message history for analytics
// ============================================

export interface WhatsAppMessageLog {
  id: string
  to: string
  templateName: string
  sentAt: Date
  status: 'sent' | 'delivered' | 'read' | 'failed'
  messageId?: string
  error?: string
}

/**
 * Log WhatsApp message to database (implement with Prisma)
 */
export async function logWhatsAppMessage(log: Omit<WhatsAppMessageLog, 'id' | 'sentAt'>) {
  // TODO: Implement with Prisma
  // await prisma.whatsappLog.create({
  //   data: {
  //     ...log,
  //     sentAt: new Date(),
  //   },
  // })

  console.log('[WhatsAppLog]', log)
}

/**
 * Get WhatsApp analytics for a student
 */
export async function getWhatsAppAnalytics(phoneNumber: string) {
  // TODO: Implement with Prisma
  // return await prisma.whatsappLog.findMany({
  //   where: { to: phoneNumber },
  //   orderBy: { sentAt: 'desc' },
  // })

  return []
}
