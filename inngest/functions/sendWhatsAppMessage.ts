// ============================================
// MESSAGING: Send WhatsApp Message (Twilio / SleekFlow)
// ============================================

import { inngest } from '@/lib/inngest/client'

/**
 * Twilio/SleekFlow Configuration
 *
 * Primary: Twilio API for WhatsApp
 * Backup: SleekFlow for advanced automation
 */
const TWILIO_ACCOUNT_SID = process.env.TWILIO_ACCOUNT_SID
const TWILIO_AUTH_TOKEN = process.env.TWILIO_AUTH_TOKEN
const TWILIO_WHATSAPP_FROM = process.env.TWILIO_WHATSAPP_FROM // e.g., "whatsapp:+14155238886"

/**
 * Send WhatsApp Message Function
 *
 * Triggered by: enrollStudentWorkflow (Step 7)
 * Template: welcome_enrollment (WhatsApp template name)
 * Provider: Twilio or SleekFlow
 *
 * SleekFlow SOP Integration:
 * - WhatsApp is for urgent/quick communication
 * - Send after email confirmation
 * - Use pre-approved templates to avoid blocking
 * - Include option to join community group
 */
export const sendWhatsAppMessage = inngest.createFunction(
  {
    id: 'send-whatsapp-message',
    name: 'Send WhatsApp Message',
    retries: 2,
  },
  {
    event: 'messaging/send-whatsapp',
  },
  async ({ event, step }) => {
    const { studentId, phoneNumber, firstName, courseName } = event.data as {
      studentId: string
      phoneNumber?: string
      firstName?: string
      courseName?: string
    }

    const result = await step.run('send-whatsapp-via-twilio', async () => {
      // Validate phone number
      if (!phoneNumber) {
        console.log(`[WhatsApp] No phone number for student ${studentId}, skipping`)
        return {
          sent: false,
          reason: 'no_phone_number',
        }
      }

      // Format phone number for WhatsApp
      // Assumes input like "+1234567890" or "1234567890"
      const formattedPhone = phoneNumber.startsWith('+')
        ? phoneNumber
        : `+${phoneNumber}`

      try {
        // Using Twilio API directly
        // In production, use the twilio package: import { Twilio } from 'twilio'
        const response = await sendTwilioWhatsApp({
          to: formattedPhone,
          templateName: 'welcome_enrollment',
          templateParams: {
            1: firstName || 'Yogi', // WhatsApp templates use numbered params
            2: courseName || 'YTT-200',
          },
        })

        return {
          sent: true,
          messageId: response.sid,
          provider: 'twilio',
          to: formattedPhone,
        }
      } catch (error) {
        console.error('[WhatsApp Error]', error)
        // Don't throw - WhatsApp is non-critical
        return {
          sent: false,
          reason: 'api_error',
          error: error instanceof Error ? error.message : 'Unknown error',
        }
      }
    })

    return {
      success: result.sent,
      ...result,
    }
  }
)

/**
 * ============================================
// SLEEKFLOW INTEGRATION (Alternative)
// ============================================
 *
 * For complex WhatsApp flows (drip campaigns, surveys, etc.)
 * SleekFlow offers visual workflow builder + API triggers
 */

export const sendSleekFlowMessage = inngest.createFunction(
  {
    id: 'send-sleekflow-message',
    name: 'Send via SleekFlow',
    retries: 2,
  },
  {
    event: 'messaging/send-sleekflow',
  },
  async ({ event, step }) => {
    const { phoneNumber, flowId, params } = event.data as {
      phoneNumber: string
      flowId: string // Pre-built flow in SleekFlow dashboard
      params: Record<string, string | number>
    }

    const result = await step.run('trigger-sleekflow-flow', async () => {
      const SLEEKFLOW_API_KEY = process.env.SLEEKFLOW_API_KEY
      const SLEEKFLOW_API_URL = 'https://api.sleekflow.com/v1/messages'

      const response = await fetch(SLEEKFLOW_API_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${SLEEKFLOW_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: phoneNumber,
          channel: 'whatsapp',
          flowId,
          params,
        }),
      })

      if (!response.ok) {
        throw new Error(`SleekFlow API error: ${response.statusText}`)
      }

      const data = await response.json()
      return data
    })

    return { success: true, ...result }
  }
)

/**
 * ============================================
// HELPER FUNCTIONS
// ============================================
 */

interface TwilioWhatsAppParams {
  to: string
  templateName: string
  templateParams: Record<string, string>
}

async function sendTwilioWhatsApp({
  to,
  templateName,
  templateParams,
}: TwilioWhatsAppParams) {
  // Direct API call to Twilio
  const url = `https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ACCOUNT_SID}/Messages.json`

  const formData = new URLSearchParams({
    To: `whatsapp:${to}`,
    From: TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886',
    // Use template content (pre-approved by WhatsApp)
    Body: formatWhatsAppTemplate(templateName, templateParams),
  })

  const auth = Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString('base64')

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formData.toString(),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Twilio error: ${error}`)
  }

  return await response.json()
}

/**
 * Format WhatsApp template message
 *
 * Note: For production, use pre-approved templates via WhatsApp Business API
 * This is a simplified version for demonstration
 */
function formatWhatsAppTemplate(
  templateName: string,
  params: Record<string, string>
): string {
  const templates: Record<string, (params: Record<string, string>) => string> = {
    welcome_enrollment: (p) =>
      `Namaste ${p['1']}! 🕉️ Welcome to Akasha Yoga Academy. Your enrollment in ${p['2']} is confirmed. Check your email for portal access. Reply HELP for support.`,
    payment_reminder: (p) =>
      `Hi ${p['1']}! Your payment of $${p['2']} is due. Complete it here: https://akashayoga.com/payment Reply STOP to opt out.`,
    enrollment_expiring: (p) =>
      `Hi ${p['1']}! Your enrollment expires in ${p['2']} days. Renew now to keep your access: https://akashayoga.com/renew`,
  }

  const template = templates[templateName]
  return template ? template(params) : `Template '${templateName}' not found`
}

/**
 * ============================================
// WHATSAPP TEMPLATES (Pre-approved)
// ============================================
 *
 * Submit these to WhatsApp Business API for approval:
 *
 * 1. welcome_enrollment
 *    "Namaste {{1}}! Welcome to Akasha Yoga Academy. Your enrollment in {{2}} is confirmed."
 *
 * 2. payment_reminder
 *    "Hi {{1}}! Your payment of {{2}} is due. Complete it at akashayoga.com/payment"
 *
 * 3. enrollment_expiring
 *    "Hi {{1}}! Your enrollment expires in {{2}} days. Renew at akashayoga.com/renew"
 */
