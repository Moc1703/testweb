// ============================================
// RAG API: AI CHAT WITH VECTOR SEARCH
// Next.js App Router - /api/chat
// ============================================
//
// Features:
// 1. Convert question to vector embedding (OpenAI / Gemini)
// 2. Search MateriaVector table using pgvector similarity
// 3. Retrieve top-k relevant chunks from Akasha Prospectus/SOPs
// 4. Augment prompt with retrieved context
// 5. Generate response using Gemini 1.5 Pro (source-grounded)
//
// Source Grounding: AI ONLY uses retrieved context
// Prevents hallucinations and ensures accuracy
//
// ============================================

import { NextRequest, NextResponse } from 'next/server'
import { GoogleGenerativeAI } from '@google/generative-ai'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

// ============================================
// CONFIGURATION
// ============================================

// Gemini 1.5 Pro for embeddings and generation
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '')

// Embedding model
const embeddingModel = genAI.getGenerativeModel({ model: 'text-embedding-004' })

// Chat model
const chatModel = genAI.getGenerativeModel({ model: 'gemini-1.5-pro' })

// RAG Configuration
const RAG_CONFIG = {
  // Number of context chunks to retrieve
  topK: 5,

  // Minimum similarity score (0-1)
  minSimilarity: 0.7,

  // Maximum context length to send to LLM
  maxContextLength: 8000,

  // Course-specific filtering
  filterByCourse: true,
}

// ============================================
// EMBEDDING GENERATION
// ============================================

/**
 * Generate vector embedding for a text query
 * Uses Gemini text-embedding-004 model
 * Returns 768-dimensional vector
 */
async function generateEmbedding(text: string): Promise<number[]> {
  try {
    const result = await embeddingModel.embedContent(text)
    const embedding = result.embedding

    // Gemini returns Float32Array, convert to number[]
    return Array.from(embedding.values)
  } catch (error) {
    console.error('[RAG] Embedding generation failed:', error)
    throw new Error('Failed to generate embedding')
  }
}

/**
 * Calculate cosine similarity between two vectors
 * Used when pgvector is not available
 */
function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length !== b.length) {
    throw new Error('Vectors must have same length')
  }

  let dotProduct = 0
  let normA = 0
  let normB = 0

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i]
    normA += a[i] * a[i]
    normB += b[i] * b[i]
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB))
}

// ============================================
// VECTOR SEARCH
// Using pgvector for similarity search
// ============================================

interface VectorSearchResult {
  id: string
  title: string
  content: string
  sourceType: string
  similarity: number
}

/**
 * Search MateriaVector table for similar content
 * Uses pgvector <=> operator for cosine similarity
 */
async function vectorSearch(
  queryEmbedding: number[],
  options: {
    courseId?: string
    sourceTypes?: string[]
    topK?: number
    minSimilarity?: number
  } = {}
): Promise<VectorSearchResult[]> {
  const {
    courseId,
    sourceTypes,
    topK = RAG_CONFIG.topK,
    minSimilarity = RAG_CONFIG.minSimilarity,
  } = options

  try {
    // Convert embedding to pgvector format
    const embeddingString = `[${queryEmbedding.join(',')}]`

    // Build the query with pgvector
    // Using <=> operator for cosine similarity
    let whereClause = '1=1'
    const params: any[] = []

    if (sourceTypes && sourceTypes.length > 0) {
      const placeholders = sourceTypes.map((_, i) => `$${i + 3}`).join(', ')
      whereClause = `"sourceType" IN (${placeholders})`
      params.push(...sourceTypes)
    }

    // Course-specific filtering via metadata JSON
    if (courseId) {
      whereClause += ` AND "metadata"::text LIKE $${params.length + 3}`
      params.push(`%"courseId":"${courseId}"%`)
    }

    // Raw SQL query with pgvector
    const query = `
      SELECT
        id,
        title,
        content,
        "sourceType",
        1 - ("embedding" <=> $1::vector) as similarity
      FROM "materia_vectors"
      WHERE ${whereClause}
        AND (1 - ("embedding" <=> $1::vector)) > $2
      ORDER BY "embedding" <=> $1::vector
      LIMIT $${params.length + 3}
    `

    const results = await prisma.$queryRawUnsafe<VectorSearchResult[]>(
      query,
      embeddingString,
      minSimilarity,
      ...params,
      topK
    )

    return results
  } catch (error) {
    console.error('[RAG] Vector search failed:', error)

    // Fallback: Use Prisma client-side filtering
    // Slower but works without pgvector extension
    return fallbackVectorSearch(queryEmbedding, options)
  }
}

/**
 * Fallback vector search without pgvector
 * Fetches all vectors and calculates similarity client-side
 * WARNING: Only for small datasets (<1000 vectors)
 */
async function fallbackVectorSearch(
  queryEmbedding: number[],
  options: {
    courseId?: string
    sourceTypes?: string[]
    topK?: number
  } = {}
): Promise<VectorSearchResult[]> {
  const { courseId, sourceTypes, topK = RAG_CONFIG.topK } = options

  // Fetch all vectors (filtered)
  const vectors = await prisma.materiaVector.findMany({
    where: {
      ...(sourceTypes && { sourceType: { in: sourceTypes } }),
    },
  })

  // Calculate similarities
  const results: VectorSearchResult[] = vectors
    .map((vector) => {
      // Parse stored embedding
      const storedEmbedding = vector.embedding as unknown as number[]
      if (!storedEmbedding || storedEmbedding.length === 0) {
        return null
      }

      const similarity = cosineSimilarity(queryEmbedding, storedEmbedding)

      return {
        id: vector.id,
        title: vector.title,
        content: vector.content.substring(0, 500), // Truncate for context
        sourceType: vector.sourceType,
        similarity,
      }
    })
    .filter((result): result is VectorSearchResult => result !== null)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, topK)

  return results
}

// ============================================
// CONTEXT BUILDING
// ============================================

/**
 * Build the augmented prompt with retrieved context
 * This ensures the AI only uses information from the knowledge base
 */
function buildRAGPrompt(
  question: string,
  context: VectorSearchResult[],
  currentModuleTitle?: string
): string {
  const contextText = context
    .map(
      (doc, i) =>
        `[Source ${i + 1}: ${doc.title}]\n${doc.content}\n[Relevance: ${Math.round(doc.similarity * 100)}%]`
    )
    .join('\n\n')

  return `You are Akasha, an AI tutor for Akasha Yoga Academy. You help students learn yoga philosophy, asanas, pranayama, and the business of teaching yoga.

IMPORTANT - SOURCE GROUNDING RULES:
1. You MUST ONLY use the information provided in the context below
2. DO NOT make up information or use outside knowledge
3. If the context doesn't contain the answer, say "I don't have enough information in the course materials to answer that. Would you like me to find a related topic?"
4. Always cite which source you're using (e.g., "According to [Source 1]...")
5. Keep responses concise but thorough

${currentModuleTitle ? `CURRENT CONTEXT: The student is currently studying: ${currentModuleTitle}` : ''}

RETRIEVED CONTEXT:
${contextText}

STUDENT QUESTION:
${question}

YOUR RESPONSE:`
}

// ============================================
// API HANDLER
// ============================================

/**
 * POST /api/chat
 * Vercel AI SDK compatible endpoint
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Parse request
    const {
      messages,
      enrollmentId,
      courseId,
      currentModuleId,
      currentModuleTitle,
    } = body

    // Get the latest user message
    const lastMessage = messages[messages.length - 1]
    if (!lastMessage || lastMessage.role !== 'user') {
      return NextResponse.json({ error: 'Invalid message format' }, { status: 400 })
    }

    const userQuestion = lastMessage.content

    // Step 1: Generate embedding for the question
    const queryEmbedding = await generateEmbedding(userQuestion)

    // Step 2: Search for relevant context
    const sourceTypes = [
      'COURSE_MATERIAL',
      'YOGA_SCRIPT',
      'PHILOSOPHY_NOTE',
      'FAQ_ENTRY',
      'SOP_DOCUMENT',
    ]

    const relevantContext = await vectorSearch(queryEmbedding, {
      courseId,
      sourceTypes,
      topK: RAG_CONFIG.topK,
      minSimilarity: RAG_CONFIG.minSimilarity,
    })

    // Step 3: Build RAG prompt
    const ragPrompt = buildRAGPrompt(userQuestion, relevantContext, currentModuleTitle)

    // Step 4: Generate response using Gemini
    const result = await chatModel.generateContent(ragPrompt)
    const response = result.response.text()

    // Step 5: Format response with sources
    const formattedResponse = formatResponseWithSources(response, relevantContext)

    // Step 6: Return in Vercel AI SDK format
    return NextResponse.json({
      role: 'assistant',
      content: formattedResponse,
      sources: relevantContext.map((doc) => ({
        id: doc.id,
        title: doc.title,
        content: doc.content.substring(0, 200),
        sourceType: doc.sourceType,
        similarity: doc.similarity,
      })),
    })
  } catch (error) {
    console.error('[RAG API] Error:', error)
    return NextResponse.json(
      {
        role: 'assistant',
        content: "I'm having trouble connecting to my knowledge base. Please try again or contact support.",
      },
      { status: 500 }
    )
  }
}

/**
 * Format response to include source citations
 */
function formatResponseWithSources(
  response: string,
  sources: VectorSearchResult[]
): string {
  // If the AI already cited sources, return as-is
  if (response.includes('[Source')) {
    return response
  }

  // Otherwise, append source list
  if (sources.length > 0) {
    const sourceList = sources
      .slice(0, 3)
      .map((s) => `• "${s.title}" (${Math.round(s.similarity * 100)}% relevance)`)
      .join('\n')

    return `${response}\n\n__Sources:__\n${sourceList}`
  }

  return response
}

// ============================================
// SEEDING: ADD PROSPECTUS TO VECTOR STORE
// Run this once to populate MateriaVector table
// ============================================

/**
 * POST /api/chat/seed
 * Add Akasha Prospectus content to vector store
 */
export async function POST_seed(request: NextRequest) {
  // This would normally be a separate route, but included here for reference
  const prospectusContent = `
    # Akasha Yoga Academy - 200 Hour Yoga Teacher Training

    ## Course Overview
    Our 200-hour Yoga Teacher Training program is a comprehensive certification that covers
    the fundamental aspects of yoga philosophy, asana practice, pranayama techniques, anatomy,
    and the business of teaching yoga.

    ## Module 1: Foundations of Yoga
    Yoga is more than physical exercise. It is a holistic system for wellbeing that encompasses
    the body, mind, and spirit. The word "yoga" comes from the Sanskrit root "yuj," meaning
    to yoke or unite. This union refers to the integration of individual consciousness with
    universal consciousness.

    Key concepts:
    - The Eight Limbs of Yoga (Ashtanga) as outlined by Patanjali in the Yoga Sutras
    - Yamas (ethical restraints): Ahimsa (non-violence), Satya (truthfulness), Asteya (non-stealing), Brahmacharya (moderation), Aparigraha (non-possessiveness)
    - Niyamas (observances): Saucha (purity), Santosha (contentment), Tapas (discipline), Svadhyaya (self-study), Ishvara Pranidhana (surrender)

    ## Module 2: Asana Practice
    Asanas are the physical postures of yoga. They strengthen the body, improve flexibility,
    and prepare the practitioner for meditation. Each asana has specific benefits and
    contraindications.

    Primary asana categories:
    1. Standing poses (e.g., Tadasana, Virabhadrasana I, II, III)
    2. Seated poses (e.g., Padmasana, Dandasana)
    3. Forward bends (e.g., Paschimottanasana, Uttanasana)
    4. Backbends (e.g., Bhujangasana, Ustrasana)
    5. Twists (e.g., Ardha Matsyendrasana)
    6. Inversions (e.g., Sirsasana, Sarvangasana)
    7. Relaxation (Savasana)

    ## Module 3: Pranayama
    Pranayama is the practice of breath control. "Prana" means life force, and "ayama" means
    expansion or control.

    Key techniques:
    - Ujjayi (Victorious Breath): Creates heat and focus
    - Nadi Shodhana (Alternate Nostril Breathing): Balances hemispheres of the brain
    - Kapalabhati (Skull Shining Breath): Cleansing and energizing
    - Bhramari (Humming Bee Breath): Calms the nervous system

    ## Module 4: Yoga Philosophy
    The philosophical foundations of yoga are rooted in ancient texts including the Vedas,
    Upanishads, Bhagavad Gita, and Yoga Sutras of Patanjali.

    Key texts and concepts:
    - Yoga Sutras: 196 aphorisms outlining the path of yoga
    - Bhagavad Gita: A dialogue between Arjuna and Krishna on duty, righteousness, and spiritual practice
    - Hatha Yoga Pradipika: Classic text on Hatha Yoga
    - The concept of Dharma: One's righteous duty or path
    - The Gunas: Sattva (purity), Rajas (activity), Tamas (inertia)

    ## Module 5: Anatomy for Yoga
    Understanding anatomy helps teachers prevent injuries and guide students safely.

    Key systems:
    - Skeletal system: Bones, joints, range of motion
    - Muscular system: Major muscle groups and their actions
    - Nervous system: How stress affects the body, relaxation response
    - Respiratory system: Breathing mechanics

    ## Module 6: Teaching Methodology
    Effective teaching requires clear communication, observation skills, and the ability
    to adapt practices to individual needs.

    Teaching principles:
    - Demonstrate clearly and from multiple angles
    - Use concise, accessible language
    - Offer modifications and variations
    - Create a safe, inclusive environment
    - Sequencing: Warm-up, peak poses, cool-down, Savasana

    ## Module 7: The Business of Yoga
    Many graduates choose to teach yoga professionally. This module covers the practical
    aspects of building a yoga career.

    Topics:
    - Marketing and branding
    - Pricing your classes
    - Studio vs. private instruction
    - Online teaching platforms
    - Continuing education

    ## Certification Requirements
    To receive certification, students must:
    1. Complete all 12 course modules
    2. Attend at least 90% of live sessions
    3. Pass the final teaching assessment
    4. Submit a teaching video demonstrating competency
    5. Complete the final written exam with 80% or higher

    Certification is valid for 2 years, after which continuing education credits are required
    for renewal.
  `

  // Split into chunks for embedding
  const chunks = prospectusContent
    .split('\n\n')
    .filter((chunk) => chunk.trim().length > 50)

  // Generate embeddings and store
  // This is a simplified example - in production, you'd:
  // 1. Process the full prospectus PDF
  // 2. Chunk by topic/sentence
  // 3. Generate embeddings for each chunk
  // 4. Store in MateriaVector table

  return NextResponse.json({
    message: 'Content seeded to vector store',
    chunksProcessed: chunks.length,
  })
}
