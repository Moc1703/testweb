// ============================================
// INNGEST CLIENT CONFIGURATION
// Next.js App Router Environment
// ============================================

import { Inngest } from 'inngest'

/**
 * Inngest Client for Akasha Yoga Academy
 *
 * Replaces: Zapier webhooks and automation
 * Benefits:
 * - Type-safe event payloads
 * - Built-in retry logic with exponential backoff
 * - Step functions for complex workflows
 * - Local development with Inngest Dev Server
 */

export const inngest = new Inngest({
  id: 'akasha-yoga-academy',
  schemas: new Map(),
})

/**
 * Event Types (TypeScript definitions for all events)
 * Add new events here to maintain type safety across workflows
 */
export const EventTypes = {
  // Payment Events
  PAYMENT_SUCCESS: 'payment/success',
  PAYMENT_FAILED: 'payment/failed',
  PAYMENT_REFUNDED: 'payment/refunded',

  // Enrollment Events
  ENROLLMENT_CREATED: 'enrollment/created',
  ENROLLMENT_EXPIRING: 'enrollment/expiring',
  ENROLLMENT_EXPIRED: 'enrollment/expired',

  // Lead Events
  LEAD_CREATED: 'lead/created',
  LEAD_STATUS_CHANGED: 'lead/status-changed',

  // Compliance Events
  COMPLIANCE_CHECK: 'compliance/check',
  COMPLIANCE_FLAGGED: 'compliance/flagged',

  // Messaging Events
  WELCOME_EMAIL_SENT: 'messaging/welcome-email-sent',
  WHATSAPP_SENT: 'messaging/whatsapp-sent',
} as const

export type EventType = (typeof EventTypes)[keyof typeof EventTypes]

/**
 * Common Event Payload Interface
 * Extend this for specific event types
 */
export interface BaseEventPayload {
  timestamp: string
  source: 'paypal' | 'wix' | 'manual' | 'system'
  correlationId?: string
}

/**
 * Payment Success Event Payload
 * Triggered by PayPal webhook on successful payment
 */
export interface PaymentSuccessPayload extends BaseEventPayload {
  paypalTransactionId: string
  paypalOrderId: string
  paypalSubscriptionId?: string

  student: {
    email: string
    firstName?: string
    lastName?: string
    phoneNumber?: string
  }

  payment: {
    amount: number
    currency: string
    status: string
    description?: string
  }

  enrollment?: {
    courseId?: string
    courseSku?: string
    // For recurring payments
    cycleNumber?: number
    totalCycles?: number
  }
}

/**
 * Helper function to send events (for manual triggering)
 */
export async function sendEvent(eventName: string, data: unknown) {
  try {
    await inngest.send({
      name: eventName,
      data,
    })
    return { success: true }
  } catch (error) {
    console.error(`Failed to send event ${eventName}:`, error)
    return { success: false, error }
  }
}
