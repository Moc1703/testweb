// ============================================
// INNGEST API ROUTE
// Next.js App Router - /api/inngest
// ============================================

import { serve } from 'inngest/neon'
import { inngest } from '@/lib/inngest/client'
import { enrollStudentWorkflow } from '@/inngest/functions/enrollStudent'
import { sendWelcomeEmail } from '@/inngest/functions/sendWelcomeEmail'
import { sendWhatsAppMessage } from '@/inngest/functions/sendWhatsAppMessage'

/**
 * Inngest API Route
 *
 * This route serves multiple purposes:
 * 1. Receives webhooks from Inngest (workflow execution signals)
 * 2. Provides the Inngest dashboard with function definitions
 * 3. Handles serve requests for local development
 *
 * Security:
 * - Inngest signs all requests with a signing key
 * - Set INNGEST_SIGNING_KEY in .env to verify requests
 * - Never expose this route without authentication in production
 */

export const runtime = 'edge'
export const dynamic = 'force-dynamic'

// Register all workflows here
// This allows Inngest to discover and execute your functions
const inngestServe = serve(inngest, [
  enrollStudentWorkflow,
  sendWelcomeEmail,
  sendWhatsAppMessage,
])

// Export the handler for Next.js App Router
export { inngestServe as GET, inngestServe as POST, inngestServe as PUT, inngestServe as OPTIONS }

/**
 * ============================================
 * PAYPAL WEBHOOK ENDPOINT (Direct Integration)
 * ============================================
 *
 * For receiving PayPal webhooks directly and converting to Inngest events
 * This is optional - you can also use Inngest's webhook URL directly in PayPal
 *
 * Route: /api/inngest/webhook/paypal
 */

export async function POST_webhook(request: Request) {
  try {
    // Verify PayPal webhook signature
    const webhookId = process.env.PAYPAL_WEBHOOK_ID
    if (!webhookId) {
      return new Response('PayPal webhook not configured', { status: 500 })
    }

    // Parse incoming webhook
    const payload = await request.json()

    // Verify PayPal signature (implementation depends on PayPal SDK)
    // const isValid = await verifyPaypalWebhook(payload, webhookId)
    // if (!isValid) {
    //   return new Response('Invalid signature', { status: 401 })
    // }

    // Route to appropriate event based on PayPal event type
    const eventType = payload.event_type

    switch (eventType) {
      case 'PAYMENT.CAPTURE.COMPLETED':
      case 'PAYMENT.SALE.COMPLETED': {
        // Transform PayPal webhook to Inngest event
        await inngest.send({
          name: 'payment/success',
          data: {
            timestamp: new Date().toISOString(),
            source: 'paypal',
            correlationId: payload.resource.id,

            paypalTransactionId: payload.resource.id,
            paypalOrderId: payload.resource.supplementary_data?.related_ids?.order_id,
            paypalSubscriptionId: payload.resource.billing_agreement_id,

            student: {
              email: payload.resource.payer?.email_address,
              firstName: payload.resource.payer?.name?.given_name,
              lastName: payload.resource.payer?.name?.surname,
              phoneNumber: payload.resource.payer?.phone?.phone_number?.national_number,
            },

            payment: {
              amount: parseFloat(payload.resource.amount?.total || '0'),
              currency: payload.resource.amount?.currency_code || 'USD',
              status: payload.resource.state,
            },

            enrollment: {
              // Extract custom parameters from PayPal custom field
              // Format: courseId=<id>&courseSku=<sku>
              courseId: extractCustomParam(payload.resource.custom, 'courseId'),
              courseSku: extractCustomParam(payload.resource.custom, 'courseSku'),
            },
          },
        })
        break
      }

      case 'PAYMENT.CAPTURE.DENIED':
      case 'PAYMENT.SALE.DENIED': {
        await inngest.send({
          name: 'payment/failed',
          data: {
            timestamp: new Date().toISOString(),
            source: 'paypal',
            paypalTransactionId: payload.resource.id,
            reason: payload.status_details?.reason,
          },
        })
        break
      }

      case 'PAYMENT.CAPTURE.REFUNDED':
      case 'PAYMENT.SALE.REFUNDED': {
        await inngest.send({
          name: 'payment/refunded',
          data: {
            timestamp: new Date().toISOString(),
            source: 'paypal',
            paypalTransactionId: payload.resource.id,
            refundAmount: parseFloat(payload.resource.amount?.total || '0'),
          },
        })
        break
      }

      default:
        console.log(`Unhandled PayPal event type: ${eventType}`)
    }

    return new Response(JSON.stringify({ received: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  } catch (error) {
    console.error('PayPal webhook error:', error)
    return new Response('Webhook processing failed', { status: 500 })
  }
}

/**
 * Helper: Extract custom parameter from PayPal custom field
 * PayPal custom field format: "key1=value1&key2=value2"
 */
function extractCustomParam(customField: string | undefined, key: string): string | undefined {
  if (!customField) return undefined

  const params = new URLSearchParams(customField)
  return params.get(key) || undefined
}

/**
 * ============================================
 * MANUAL TRIGGER ENDPOINT
 * For testing workflows without actual webhooks
 * ============================================
 *
 * Route: /api/inngest/trigger
 *
 * Usage:
 * POST /api/inngest/trigger
 * {
 *   "event": "payment/success",
 *   "data": { ... }
 * }
 */
export async function POST_trigger(request: Request) {
  try {
    const body = await request.json()
    const { event, data } = body

    if (!event || !data) {
      return new Response(
        JSON.stringify({ error: 'Missing event or data' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    // Validate event exists
    const validEvents = ['payment/success', 'payment/failed', 'enrollment/created']
    if (!validEvents.includes(event)) {
      return new Response(
        JSON.stringify({ error: 'Invalid event type', validEvents }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    await inngest.send({ name: event, data })

    return new Response(
      JSON.stringify({ success: true, eventTriggered: event }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Manual trigger error:', error)
    return new Response('Trigger failed', { status: 500 })
  }
}
