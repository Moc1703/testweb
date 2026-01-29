# TESTING GUIDE - Akasha Single Box
## Step-by-Step Setup and Verification

---

## Prerequisites Checklist

| Item | Required Version | How to Check |
|------|------------------|--------------|
| Node.js | 18+ | `node --version` |
| pnpm | 8+ | `pnpm --version` |
| PostgreSQL | 14+ | `psql --version` |
| Git | Latest | `git --version` |

---

## Step 1: Project Setup

```bash
# Navigate to project directory
cd C:\Users\Christian\Desktop\Akasha

# Initialize Next.js project (if not already done)
pnpm create next-app@latest . --typescript --tailwind --app-router --yes

# Install core dependencies
pnpm add @prisma/client @react-email/components resend twilio ai
pnpm add @google/generative-ai
pnpm add -D prisma @react-email/components

# Install Inngest
pnpm add inngest
```

---

## Step 2: Database Setup

### 2a. Install PostgreSQL

**Option A: Docker (Recommended)**
```bash
docker run --name akasha-db -e POSTGRES_PASSWORD=akasha123 -e POSTGRES_DB=akasha -p 5432:5432 -d postgres:15
```

**Option B: Local Installation**
- Download from: https://www.postgresql.org/download/windows/

### 2b. Configure Prisma

Create `.env` file:
```env
DATABASE_URL="postgresql://postgres:akasha123@localhost:5432/akasha"
```

### 2c. Run Migrations

```bash
# Generate Prisma client
pnpm prisma generate

# Push schema to database (dev mode)
pnpm prisma db push

# OR create migration (production mode)
pnpm prisma migrate dev --name init
```

### 2d. Enable pgvector

```bash
# Connect to database
psql -U postgres -d akasha

# Enable extension
CREATE EXTENSION IF NOT EXISTS vector;

# Verify
\dx pgvector
```

---

## Step 3: Environment Variables

Create `.env.local`:

```env
# Database
DATABASE_URL="postgresql://postgres:akasha123@localhost:5432/akasha"

# API Keys (Get from respective services)
# Resend (Email) - https://resend.com/api-keys
RESEND_API_KEY="re_xxxxxxxxxxxx"

# Google Gemini (AI) - https://makersuite.google.com/app/apikey
GEMINI_API_KEY="AIzaxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"

# Twilio (WhatsApp) - https://console.twilio.com
TWILIO_ACCOUNT_SID="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
TWILIO_AUTH_TOKEN="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
TWILIO_WHATSAPP_FROM="whatsapp:+14155238886"

# Inngest (Automation) - https://app.inngest.com
INNGEST_SIGNING_KEY="sign_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
INNGEST_EVENT_KEY="evt_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
INNGEST_SERVE_ENDPOINT="http://localhost:8288"

# Cloudflare Stream (Video) - https://dash.cloudflare.com/
NEXT_PUBLIC_CLOUDFLARE_CUSTOMER_ID="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
CLOUDFLARE_API_TOKEN="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"

# NextAuth
NEXTAUTH_SECRET="your-secret-key-here-generate-with-openssl-rand-base64-32"
NEXTAUTH_URL="http://localhost:3000"
```

---

## Step 4: Start Development Server

```bash
# Terminal 1: Next.js dev server
pnpm dev

# Terminal 2: Inngest dev server (for automation)
npx inngest-cli dev
```

Visit: http://localhost:3000

---

## Step 5: Testing Checklist

### 5.1 Database Test
```bash
# Test database connection
pnpm prisma studio
# Opens at http://localhost:5555
```

**Expected:** Prisma Studio opens with empty tables

### 5.2 CRM Dashboard Test
Visit: http://localhost:3000/admin/crm

**Expected:** Dashboard loads with "No students found" message

### 5.3 Student Portal Test
Visit: http://localhost:3000/dashboard

**Expected:** "No Active Enrollments" or redirect to login

### 5.4 API Endpoints Test

```bash
# Test students API
curl http://localhost:3000/api/admin/students

# Expected: {"students":[],"total":0,"limit":50,"offset":0}
```

### 5.5 AI Chat Test
```bash
# Test chat API (needs GEMINI_API_KEY)
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"What is yoga?"}]}'
```

---

## Step 6: Seed Test Data

Create `prisma/seed.ts`:

```typescript
import { PrismaClient, LeadStatus, ComplianceStatus, EnrollmentStatus } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  // Create a test student
  const student = await prisma.student.create({
    data: {
      email: 'test@akashayoga.com',
      firstName: 'Test',
      lastName: 'Student',
      phoneNumber: '+15551234567',
      leadStatus: LeadStatus.ENROLLED,
      complianceStatus: ComplianceStatus.COMPLIANT,
    },
  })

  // Create a course
  const course = await prisma.course.create({
    data: {
      name: '200-Hour Yoga Teacher Training',
      sku: 'YTT-200',
      basePrice: 649,
      salePrice: 649,
      durationDays: 365,
      isActive: true,
    },
  })

  // Create enrollment
  const enrollment = await prisma.enrollment.create({
    data: {
      studentId: student.id,
      courseId: course.id,
      enrolledAt: new Date(),
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      status: EnrollmentStatus.ACTIVE,
      paymentPlan: 'FULL_UPFRONT',
      modulesCompleted: 0,
      totalModules: 8,
    },
  })

  // Create a sample vector for RAG test
  await prisma.$executeRaw`
    INSERT INTO materia_vectors (id, title, content, "sourceType", embedding)
    VALUES (
      'test-vector-1',
      'What is Yoga?',
      'Yoga is a practice that connects the body, breath, and mind. The word "yoga" comes from the Sanskrit root "yuj," meaning to yoke or unite.',
      'PHILOSOPHY_NOTE',
      '[0.1, -0.2, 0.05, 0.3, -0.1]'::vector
    )
  `

  console.log('✅ Seed complete!')
  console.log('Student:', student.email)
  console.log('Enrollment:', enrollment.id)
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
```

Run seed:
```bash
pnpm ts-node prisma/seed.ts
```

---

## Step 7: Verify Each Feature

| Feature | URL | Command/Action | Expected Result |
|---------|-----|----------------|-----------------|
| Database | localhost:5555 | `pnpm prisma studio` | See seeded data |
| CRM Dashboard | /admin/crm | Visit page | See test student |
| Student Portal | /dashboard | Visit page | See enrollment |
| AI Chat | /dashboard | Click "Ask Akasha" | Chat loads |
| Email Service | - | Test via API | Email sent |
| WhatsApp | - | Test via API | Message sent |

---

## Common Issues & Fixes

| Issue | Solution |
|-------|----------|
| `prisma:command not found` | Run `pnpm install` |
| `connection refused` | Check PostgreSQL is running |
| `pgvector does not exist` | Run `CREATE EXTENSION vector;` in psql |
| `Module not found` | Check file paths match imports |
| `API key invalid` | Verify `.env.local` values |

---

## Quick Test Commands

```bash
# Test 1: Check database
pnpm prisma studio

# Test 2: Run dev server
pnpm dev

# Test 3: Run Inngest
npx inngest-cli dev

# Test 4: Seed data
pnpm ts-node prisma/seed.ts

# Test 5: Check types
pnpm tsc --noEmit
```

---

## Next Steps After Testing

1. ✅ If all tests pass → Proceed to Phase 5
2. ⚠️ If errors occur → Run diagnostics
3. 📝 Document any issues found
