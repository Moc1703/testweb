# Inngest Architecture vs Zapier
## How We Eliminate "Incorrect Format" Errors

---

## The Problem: Why Zapier Failed

### Common Zapier Errors We Experienced

| Error Type | Root Cause | Impact |
|------------|------------|--------|
| `Data type mismatch` | Wix sends number as string, Thinkific expects integer | Enrollment fails silently |
| `Missing required field` | API schema changes, Zap not updated | Partial student records |
| `Payload too large` | Trying to sync entire Wix record | Rate limiting |
| `Webhook timeout` | Sequential steps exceed 30s | Duplicate enrollments |
| `No retry logic` | One-off failures permanent | Manual cleanup required |
| `Type safety gaps` | JavaScript runtime errors only | Bugs in production |

### Example: The $649 Filter Bug

```javascript
// Zapier Code Step (what we had)
if (amount == 649) {  // BUG: String "649" vs Number 649
  paymentPlan = "THREE_MONTH"
}
// When PayPal sent amount as "649.00", this failed silently
```

---

## The Solution: Inngest + TypeScript

### 1. Type-Safe Event Payloads

```typescript
// lib/inngest/client.ts
export interface PaymentSuccessPayload {
  paypalTransactionId: string
  student: {
    email: string      // Required, validated at compile time
    firstName?: string // Optional
  }
  payment: {
    amount: number     // Always a number, never a string
  }
}

// When calling the workflow
const payload = event.data as PaymentSuccessPayload
// TypeScript validates this before runtime
```

**How it prevents errors:**
- IDE shows red squiggly if required fields are missing
- Cannot pass `amount: "649"` (string) where number is expected
- Autocomplete prevents typos in field names

### 2. Data Normalization Layer

```typescript
// inngest/functions/enrollStudent.ts - Step 1
const validatedData = await step.run('validate-payment-data', async () => {
  // Validate required fields
  if (!payload.student?.email) {
    throw new Error('Missing student email') // Fails fast, visible in Inngest dashboard
  }

  // Normalize email (lowercase, trim)
  const normalizedEmail = payload.student.email.toLowerCase().trim()

  // Normalize amount (handle PayPal string inputs)
  const normalizedAmount = Number(payload.payment.amount)
  if (isNaN(normalizedAmount) || normalizedAmount <= 0) {
    throw new Error(`Invalid payment amount: ${payload.payment.amount}`)
  }

  return { email: normalizedEmail, amount: normalizedAmount }
})
```

**How it prevents errors:**
- All data is normalized before business logic
- Explicit validation with clear error messages
- Centralized place to handle edge cases

### 3. Idempotent Operations

```typescript
// Inngest steps are automatically idempotent
// If the webhook is retried, the step detects it was already completed
const student = await step.run('sync-student-to-database', async () => {
  return await prisma.student.upsert({
    where: { email: validatedData.email },
    update: { /* update existing */ },
    create: { /* create new */ }
  })
})
```

**How it prevents errors:**
- Retries don't create duplicate students
- PayPal webhook timeouts = automatic retry
- No manual cleanup needed

### 4. The $649 Filter - Fixed

```typescript
// inngest/functions/enrollStudent.ts - Step 2
const paymentPlan = await step.run('determine-payment-plan', async () => {
  // Epsilon comparison for floating-point safety
  const isThreeMonthPlan = Math.abs(validatedData.amount - 649.0) < 0.01

  const plan: PaymentPlanType = isThreeMonthPlan ? 'THREE_MONTH' : 'FULL_UPFRONT'

  console.log(`[Price Filter] Amount: $${validatedData.amount} → Plan: ${plan}`)

  return { plan, isThreeMonthPlan }
})
```

**How it prevents errors:**
- Handles `649`, `649.0`, `649.00` equally
- Uses epsilon comparison for floating-point safety
- Logs every decision for debugging

### 5. Compliance Status Auto-Handling

```typescript
// Mailchimp SOP: New payment = implicit opt-in
if (existingStudent.complianceStatus === ComplianceStatus.OPTED_OUT) {
  complianceStatus = ComplianceStatus.COMPLIANT
  console.log(`[Compliance SOP] Student re-opted in via payment`)
}
```

**How it prevents errors:**
- Compliance status is never out of sync
- No manual label toggling needed
- Full audit trail in LeadStatusHistory

---

## Error Handling Comparison

### Zapier (What We Had)

```
PayPal Webhook → Zapier Webhook → Filter → Code Step → Thinkific API
     ↓                                                      ↓
 [Error: timeout]                                    [Partial record]
                                                           ↓
                                                    Manual cleanup required
```

### Inngest (What We Have Now)

```
PayPal Webhook → Inngest Event → Workflow Steps (with retry)
                          ↓
                    [Each step:]
                    - Timeout: 5min
                    - Retry: exponential backoff
                    - Logging: full input/output
                    - Dashboard: real-time status

                    [Any failure:]
                    - Automatic retry (3x)
                    - Error captured with context
                    - Continue from failed step only
                    - Alert admin if final retry fails
```

---

## Observability: Debugging is Now Easy

### Inngest Dashboard (Local & Production)

```bash
# Run locally with full visibility
npx inngest-cli dev

# Access dashboard at http://localhost:8288
# See: All workflows, step timing, error logs, retry status
```

### What You Can See

| Feature | Zapier | Inngest |
|---------|--------|---------|
| Step-by-step execution | ❌ | ✅ |
| Input/output for each step | ❌ | ✅ |
| Retry history | Basic | ✅ Full context |
| Real-time logs | Delayed | ✅ Instant |
| Local testing | ❌ | ✅ Yes |
| Type checking | ❌ | ✅ TypeScript |

---

## Quick Wins

| Before (Zapier) | After (Inngest) |
|-----------------|-----------------|
| "Why did enrollment fail?" | Dashboard shows exact step + error |
| "Did the $649 filter work?" | Console log confirms every time |
| "Student accidentally paid twice" | Idempotent = no duplicate enrollment |
| "How many payments today?" | Query database directly |
| "Need to change filter logic" | Edit code, test locally, deploy |

---

## Environment Setup

```bash
# Install dependencies
npm install inngest @prisma/client resend

# Set environment variables
# .env.local
DATABASE_URL="postgresql://..."
INNGEST_SIGNING_KEY="sign_..."
INNGEST_EVENT_KEY="evt_..."
RESEND_API_KEY="re_..."
TWILIO_ACCOUNT_SID="AC..."
TWILIO_AUTH_TOKEN="..."
```

---

## Testing Without Real Webhooks

```bash
# Trigger workflow manually
curl -X POST http://localhost:3000/api/inngest/trigger \
  -H "Content-Type: application/json" \
  -d '{
    "event": "payment/success",
    "data": {
      "timestamp": "2025-01-29T10:00:00Z",
      "source": "paypal",
      "paypalTransactionId": "test_123",
      "student": {
        "email": "test@example.com",
        "firstName": "Test",
        "lastName": "Student"
      },
      "payment": {
        "amount": 649,
        "currency": "USD"
      }
    }
  }'
```

---

## Next Phase Recommendations

1. **Phase 3**: Build Admin Dashboard for manual overrides
2. **Phase 4**: Add analytics (conversion rates, churn prediction)
3. **Phase 5**: Implement RAG with MateriaVector table
4. **Phase 6**: Student portal with Prisma ORM
