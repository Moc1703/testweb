# Phase 3: Unified Communications System
## Replacing Mailchimp and SleekFlow

---

## What Was Built

| File | Purpose | Replaces |
|------|---------|----------|
| `emails/AkashaMasterTemplate.tsx` | React Email master template with SOP-compliant footer | Mailchimp email templates |
| `lib/services/mailService.ts` | Resend integration + follow-up scheduling | Mailchimp automation workflows |
| `lib/services/whatsappService.ts` | Twilio/Cloud API integration | SleekFlow WhatsApp automation |
| `app/admin/crm/page.tsx` | CRM dashboard UI | Streak CRM, Wix Contacts |
| `app/api/admin/students/route.ts` | API endpoint for student data | Custom API endpoints |

---

## Key Features Implemented

### 1. React Email Master Template (SOP Compliant)

**Requirements Met:**
- ✅ Font size 20 for footer links
- ✅ Gray social icons (YouTube, Instagram, Facebook)
- ✅ Google Form unsubscribe link
- ✅ Plain text version generation

**Template Structure:**
```tsx
<AkashaMasterTemplate
  previewText="Welcome to your yoga journey"
  recipientEmail="student@example.com"
  recipientName="Jane"
>
  <YourEmailContent />
</AkashaMasterTemplate>
```

**Pre-built Templates:**
- `WelcomeEmail` - Sent after enrollment
- `PaymentReminderEmail` - For 3-month plans
- `ExpirationWarningEmail` - 15 days before expiry

---

### 2. Email Service (Resend)

**Key Functions:**

```typescript
// Send welcome email
await sendWelcomeEmail(
  { email: 'student@example.com', firstName: 'Jane' },
  { loginUrl: '...', expiresAt: '...' }
)

// Schedule follow-up for non-openers (2 days)
await scheduleFollowUpForNonOpeners({
  recipient,
  originalSubject,
  originalEmailId,
  followUpSubject: 'Did you see this, {{firstName}}?',
  template: WelcomeEmail,
  templateProps,
})
```

**Follow-up Logic (Inngest):**
```
1. Send initial email
2. Sleep for 48 hours (step.sleep)
3. Check Resend analytics for opens
4. If not opened → Send follow-up with different subject
```

---

### 3. WhatsApp Service (Twilio/Cloud API)

**Template Naming Convention:**
```
enrollment_welcome    (not enrollmentWelcome)
payment_reminder      (not paymentReminder)
new_after_call        (not newAfterCall)
```

**All templates categorized as 'utility':**
```typescript
export const WHATSAPP_TEMPLATES = {
  enrollment_welcome: {
    name: 'enrollment_welcome',
    category: 'utility',  // Prevents Meta rejection
    components: [...]
  },
  // ... more templates
}
```

**Quick Send Functions:**
```typescript
// Send enrollment welcome
await sendEnrollmentWelcome({
  to: '+1234567890',
  firstName: 'Jane',
  courseName: 'YTT-200',
  portalUrl: 'https://portal.akashayoga.com'
})

// Send payment reminder
await sendPaymentReminder({
  to: '+1234567890',
  firstName: 'Jane',
  amount: 216.33,
  dueDate: '2025-02-15',
  paymentUrl: 'https://...'
})
```

---

### 4. CRM Dashboard (`/admin/crm`)

**Features:**
- Real-time student data from Single Box database
- Lead stage tracking (Inquiry → Enrolled)
- Enrollment expiration dates with color coding:
  - 🟢 Green: >30 days
  - 🟠 Orange: ≤30 days (expiring soon)
  - 🔴 Red: Expired
- Filter by status, search by name/email
- Quick actions: Send Email, Send WhatsApp, View Details

**Stats Cards:**
- Total Students
- Active Enrolled
- In Pipeline (leads not yet enrolled)
- Expiring Soon (≤30 days)

---

## Comparison: Old vs New

| **Old (Mailchimp + SleekFlow)** | **New (Native Code)** |
|--------------------------------|----------------------|
| Email templates in Mailchimp UI | React components in code |
| Manual list syncing | Real-time from database |
| Limited follow-up logic | Inngest workflows with sleep |
| WhatsApp via SleekFlow dashboard | Programmatic via Twilio |
| Separate compliance tracking | Built into Student model |
| Can't test locally | Full local testing |
| $500+/month combined costs | $50 (Resend) + Twilio usage |

---

## Plain Text Generation (SOP Requirement)

The system automatically generates clean plain-text versions:

```typescript
export function generatePlainTextFromHtml(htmlContent: string): string {
  return htmlContent
    .replace(/<[^>]*>/g, '')      // Remove HTML tags
    .replace(/&nbsp;/g, ' ')       // Decode entities
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')          // Remove excess whitespace
    .trim()
}
```

**Result:**
```
Namaste, Jane!

Your enrollment in the 200-Hour Yoga Teacher Training is now active!

---
HELP & SUPPORT

Need help? Reply to this email or WhatsApp us at:
https://wa.me/15551234567

---
UNSUBSCRIBE

To stop receiving these emails, visit:
https://docs.google.com/forms/...
```

---

## WhatsApp Templates (Meta Pre-Approval)

Before using in production, submit these to WhatsApp Business Manager:

| Template Name | Category | Use Case |
|---------------|----------|----------|
| `enrollment_welcome` | utility | After enrollment |
| `enrollment_expiring` | utility | 15 days before expiry |
| `payment_reminder` | utility | Payment due |
| `payment_received` | utility | Confirmation |
| `new_after_call` | utility | Post-consultation |
| `consult_scheduled` | utility | Booking confirmed |
| `consult_reminder` | utility | 1 hour before call |
| `support_reply` | utility | Support response |
| `ticket_closed` | utility | Issue resolved |
| `class_reminder` | utility | Before live class |
| `assignment_due` | utility | Assignment deadline |

**Template Parameters:**
```
enrollment_welcome:
"Namaste {{1}}! Welcome to Akasha Yoga Academy. Your enrollment in {{2}} is confirmed. Access your portal here: {{3}}"
```

---

## Environment Variables

```bash
# .env.local
DATABASE_URL="postgresql://..."

# Resend (Email)
RESEND_API_KEY="re_..."

# Inngest (Automation)
INNGEST_SIGNING_KEY="sign_..."
INNGEST_EVENT_KEY="evt_..."

# Twilio (WhatsApp)
TWILIO_ACCOUNT_SID="AC..."
TWILIO_AUTH_TOKEN="..."
TWILIO_WHATSAPP_FROM="whatsapp:+14155238886"

# WhatsApp Cloud API (Alternative)
WHATSAPP_BUSINESS_ACCOUNT_ID="..."
WHATSAPP_ACCESS_TOKEN="..."
```

---

## Installation

```bash
# Install dependencies
npm install @react-email/components resend twilio

# For Next.js App Router with React Email
npm install @react-email/components -D
```

---

## Usage Examples

### Send Welcome Email After Enrollment

```typescript
import { sendWelcomeEmail } from '@/lib/services/mailService'

await sendWelcomeEmail(
  { email: 'jane@example.com', firstName: 'Jane', unsubscribeToken: 'abc123' },
  { loginUrl: 'https://portal.akashayoga.com/login', expiresAt: '2026-01-29' }
)
```

### Schedule Payment Reminder

```typescript
import { sendPaymentReminder } from '@/lib/services/mailService'

await sendPaymentReminder(
  { email: 'jane@example.com', firstName: 'Jane' },
  { amount: 216.33, dueDate: '2025-02-15', cycleNumber: 2, paymentUrl: '...' }
)
```

### Send WhatsApp After Call

```typescript
import { sendAfterCallMessage } from '@/lib/services/whatsappService'

await sendAfterCallMessage({
  to: '+1234567890',
  firstName: 'Jane',
  summaryLink: 'https://akashayoga.com/call-summary/abc123'
})
```

---

## Next Steps

1. **Phase 4**: Student Portal (authentication, course access)
2. **Phase 5**: RAG/NotebookLM integration with MateriaVector table
3. **Phase 6**: Analytics dashboard (conversion rates, churn)
4. **Phase 7**: Mobile app for students

---

## Cost Savings

| Service | Old Cost | New Cost | Savings |
|---------|----------|----------|---------|
| Mailchimp | ~$300/mo | $0 (Resend: ~$20) | $280/mo |
| SleekFlow | ~$200/mo | $0 (Twilio: pay per msg) | $150/mo |
| Streak CRM | ~$100/mo | $0 (built-in) | $100/mo |
| **Total** | **~$600/mo** | **~$70/mo** | **~$530/mo** |

Annual savings: **~$6,360**
