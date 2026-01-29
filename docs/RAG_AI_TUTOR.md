# Phase 4: Student Portal & AI Tutor (RAG)
## NotebookLM-Style AI Assistant for Akasha Yoga Academy

---

## What Was Built

| File | Purpose |
|------|---------|
| `app/dashboard/page.tsx` | Student Portal with course list, video player, progress tracking |
| `components/AiTutor.tsx` | Chat interface sidebar ("Ask Akasha") |
| `app/api/chat/route.ts` | RAG API with vector search and Gemini 1.5 Pro |
| `app/actions/enrollment.ts` | Server Actions for progress tracking and expiry logic |

---

## Key Features Implemented

### 1. Student Dashboard (`/dashboard`)

**Clean, Minimalist UI with Tailwind CSS:**
- Active courses from Enrollment table
- Days remaining counter with visual progress bar
- Module list with completion status
- Video player with progress tracking

**Video Player Features:**
- Cloudflare Stream integration (placeholder)
- Progress tracking at 90% = module complete
- Restores saved progress on return
- Server Action updates Prisma on completion

**Expiry Logic:**
- Real-time expiry checking (every minute)
- "Access Expired" overlay when past 365 days
- Renewal link for expired enrollments
- Visual countdown with color coding

### 2. AI Tutor ("Ask Akasha")

**Chat Interface:**
- Sidebar with expand/collapse toggle
- Context-aware quick prompts based on current module
- Message bubbles with source citations
- Loading state with thinking indicator

**Features:**
- Knows current course/module context
- Quick prompts for common questions
- Source grounding shows retrieved documents
- Similarity scores for transparency

### 3. RAG Implementation (`/api/chat`)

**Workflow:**
```
User Question
    ↓
1. Generate Embedding (Gemini text-embedding-004)
    ↓
2. Vector Search (pgvector similarity search)
    ↓
3. Retrieve Top-K Relevant Chunks
    ↓
4. Augment Prompt with Context
    ↓
5. Generate Response (Gemini 1.5 Pro)
    ↓
6. Return with Source Citations
```

---

## How pgvector Makes AI Understand Akasha Data

### What is pgvector?

**pgvector** is a PostgreSQL extension for vector similarity search. It enables:

1. **Storing embeddings** as vector columns (768-dimensional for Gemini)
2. **Fast similarity search** using cosine distance operator (`<=>`)
3. **Indexing** for performant queries on large datasets

### Database Schema for RAG

```sql
-- Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- MateriaVector table for storing knowledge base
CREATE TABLE materia_vectors (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  source_type TEXT NOT NULL,
  embedding vector(768),  -- Gemini embedding dimension
  metadata JSONB,
  is_public BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index for fast similarity search
CREATE INDEX materia_vectors_embedding_idx
ON materia_vectors
USING ivfflat (embedding vector_cosine_ops)
WITH (lists = 100);
```

### How Vector Search Works

**1. Document Embedding (One-time):**
```typescript
// For each chunk of the Akasha Prospectus:
const embedding = await generateEmbedding(prospectusChunk)
await prisma.materiaVector.create({
  data: {
    title: 'Yoga Philosophy - Eight Limbs',
    content: prospectusChunk,
    sourceType: 'PHILOSOPHY_NOTE',
    embedding, // Stored as pgvector
  }
})
```

**2. Query Embedding (Real-time):**
```typescript
// Convert student's question to vector
const queryEmbedding = await generateEmbedding(
  "What are the yamas and niyamas?"
)
```

**3. Similarity Search:**
```sql
-- pgvector cosine similarity search
SELECT id, title, content,
       1 - (embedding <=> '[0.1, -0.2, ...]') as similarity
FROM materia_vectors
WHERE 1 - (embedding <=> '[0.1, -0.2, ...]') > 0.7
ORDER BY embedding <=> '[0.1, -0.2, ...]'
LIMIT 5;
```

**4. Result:**
- Returns top 5 most similar chunks
- Each with similarity score (0-1)
- Used as context for AI response

### Why Cosine Similarity?

Cosine similarity measures the angle between two vectors:
- **1.0** = identical meaning (same direction)
- **0.7+** = highly relevant (good for RAG)
- **0.5** = somewhat related
- **0.0** = unrelated (orthogonal)

```typescript
function cosineSimilarity(a: number[], b: number[]): number {
  const dotProduct = a.reduce((sum, val, i) => sum + val * b[i], 0)
  const normA = Math.sqrt(a.reduce((sum, val) => sum + val * val, 0))
  const normB = Math.sqrt(b.reduce((sum, val) => sum + val * val, 0))
  return dotProduct / (normA * normB)
}
```

---

## Source Grounding: Preventing Hallucinations

**The Problem:** LLMs can make up information (hallucinate)

**Our Solution:** Source Grounding via RAG

```typescript
const SYSTEM_PROMPT = `
IMPORTANT - SOURCE GROUNDING RULES:
1. You MUST ONLY use the information provided in the context below
2. DO NOT make up information or use outside knowledge
3. If the context doesn't contain the answer, say:
   "I don't have enough information in the course materials to answer that."
4. Always cite which source you're using (e.g., "According to [Source 1]...")
`

const ragPrompt = buildRAGPrompt(question, retrievedContext)
const response = await gemini.generate(ragPrompt)
```

**Example:**

| **Without RAG** | **With RAG (Source Grounded)** |
|-----------------|-------------------------------|
| "The yamas are ethical guidelines including non-violence, truthfulness, and non-stealing. They originated from ancient texts around 500 BCE." | "According to [Source 1], the yamas are ethical restraints that include Ahimsa (non-violence), Satya (truthfulness), Asteya (non-stealing), Brahmacharya (moderation), and Aparigraha (non-possessiveness)." |
| May include incorrect date or make up details | Only uses information from the retrieved course material |

---

## Video Progress Tracking

**Cloudflare Stream Integration:**

```typescript
// Track progress at 90% watched
const handleTimeUpdate = () => {
  const { currentTime, duration } = videoRef.current
  const progress = Math.round((currentTime / duration) * 100)

  if (progress >= 90 && !hasTracked) {
    setHasTracked(true)
    updateVideoProgress({ enrollmentId, moduleId })
  }
}
```

**Server Action:**

```typescript
'use server'

export async function updateVideoProgress(input: {
  enrollmentId: string
  moduleId: string
  progress?: number
}) {
  // Only mark complete at 90%+
  if (progress < 90) return { success: false }

  // Upsert progress record
  await prisma.moduleProgress.upsert({
    where: { enrollmentId_moduleId: { enrollmentId, moduleId } },
    update: { completed: true, completedAt: new Date() },
    create: { enrollmentId, moduleId, completed: true }
  })

  // Update enrollment summary
  await updateEnrollmentProgress(enrollmentId)

  return { success: true }
}
```

---

## 365-Day Expiry Logic

**Checking Expiry:**

```typescript
// Client-side: Check every minute
useEffect(() => {
  const interval = setInterval(() => {
    enrollments.forEach((enrollment) => {
      if (new Date(enrollment.expiresAt) < new Date()) {
        handleExpiredEnrollment(enrollment.id)
      }
    })
  }, 60000)

  return () => clearInterval(interval)
}, [enrollments])
```

**Server-side:**

```typescript
export async function checkExpiryStatus(enrollmentId: string) {
  const enrollment = await prisma.enrollment.findUnique({
    where: { id: enrollmentId }
  })

  const isExpired = new Date(enrollment.expiresAt) < new Date()

  // Auto-update status if expired
  if (isExpired && enrollment.status === 'ACTIVE') {
    await prisma.enrollment.update({
      where: { id: enrollmentId },
      data: { status: 'EXPIRED' }
    })
  }

  return { expired: isExpired, daysRemaining: ... }
}
```

---

## Seeding the Knowledge Base

**Process:**

1. **Extract content** from Akasha Prospectus PDF
2. **Chunk into sections** (by topic, ~500 tokens each)
3. **Generate embeddings** for each chunk
4. **Store in MateriaVector** table with metadata

**Example Chunk:**

```typescript
{
  title: "The Eight Limbs of Yoga",
  content: "Ashtanga yoga, the eight limbs of yoga,...",
  sourceType: "PHILOSOPHY_NOTE",
  embedding: [0.1, -0.2, 0.05, ...], // 768 dimensions
  metadata: {
    courseId: "YTT-200",
    moduleId: "mod-1",
    chapter: "Foundations"
  }
}
```

**Seeding Script:**

```bash
# Run once to populate vector store
npm run seed:vectors
```

---

## Environment Variables

```bash
# .env.local
DATABASE_URL="postgresql://...?pgvector=true"

# Google Gemini AI
GEMINI_API_KEY="AIza..."

# Cloudflare Stream (Video)
NEXT_PUBLIC_CLOUDFLARE_CUSTOMER_ID="abc123"
CLOUDFLARE_API_TOKEN="..."

# NextAuth (Authentication)
NEXTAUTH_SECRET="..."
NEXTAUTH_URL="http://localhost:3000"
```

---

## Installing pgvector

**On PostgreSQL:**

```sql
-- Enable extension
CREATE EXTENSION IF NOT EXISTS vector;

-- Verify
SELECT * FROM pg_extension WHERE extname = 'vector';
```

**With Prisma:**

```prisma
// schema.prisma
model MateriaVector {
  id          String   @id
  title       String
  content     String   @db.Text
  sourceType  String
  embedding   Unsupported("vector(768)")?
  metadata    Json?
  isPublic    Boolean  @default(false)

  @@map("materia_vectors")
}
```

---

## Example Conversations

| **Student Question** | **AI Response (with RAG)** |
|----------------------|----------------------------|
| "What are the yamas?" | "According to [Source 1: Foundations of Yoga], the yamas are five ethical restraints: Ahimsa (non-violence), Satya (truthfulness), Asteya (non-stealing), Brahmacharya (moderation), and Aparigraha (non-possessiveness)." |
| "How do I do headstand safely?" | "Based on [Source 3: Asana Foundations], Sirsasana (headstand) requires: 1) Strong foundation with forearms and crown, 2) Engaged shoulders, 3) Core engagement. Always learn with a qualified teacher first. Would you like preparation exercises?" |
| "What's the meaning of yoga?" | "[Source 1] explains that 'yoga' comes from the Sanskrit root 'yuj,' meaning to yoke or unite. This represents the integration of individual consciousness with universal consciousness." |

---

## Next Steps

1. **Authentication**: Add NextAuth for student login
2. **Video Hosting**: Set up Cloudflare Stream with real videos
3. **Seed Content**: Process full Akasha Prospectus into vectors
4. **Testing**: Validate RAG responses for accuracy
5. **Analytics**: Track student engagement and AI usage

---

## Cost Estimates

| Service | Usage | Cost |
|---------|-------|------|
| Gemini 1.5 Pro | ~10K questions/month | ~$20 |
| Gemini Embeddings | ~500 chunks | One-time ~$1 |
| pgvector (PostgreSQL) | Included with DB | $0 |
| Cloudflare Stream | 100hrs video stored | ~$5/mo |

**Total**: ~$25-30/month for AI + video hosting
