// ============================================
// AI TUTOR COMPONENT - "Ask Akasha"
// RAG-powered AI assistant for students
// ============================================
//
// Features:
// - Chat interface using Vercel AI SDK
// - Gemini 1.5 Pro for reasoning
// - RAG: Retrieves relevant context from MateriaVector table
// - Source Grounding: Cites sources in responses
// - Context-aware: Knows current course/module
//
// Usage:
//   <AiTutor enrollmentId="..." courseId="..." currentModule={...} />
//
// ============================================

'use client'

import { useChat } from 'ai/react'
import { useState, useRef, useEffect } from 'react'
import type { CourseModule } from '@/app/dashboard/page'

// ============================================
// TYPES
// ============================================

interface Source {
  id: string
  title: string
  content: string
  sourceType: string
  similarity: number
}

interface AiTutorProps {
  enrollmentId?: string
  courseId?: string
  currentModule?: CourseModule | null
}

// ============================================
// QUICK PROMPTS
// Context-aware suggestions based on current module
// ============================================

const QUICK_PROMPTS = [
  'Explain this topic simply',
  'What should I focus on?',
  'How does this connect to previous lessons?',
  'Give me a practice exercise',
]

// ============================================
// COMPONENT
// ============================================

export default function AiTutor({ enrollmentId, courseId, currentModule }: AiTutorProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [sources, setSources] = useState<Source[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Vercel AI SDK hook
  const { messages, input, handleInputChange, handleSubmit, isLoading } = useChat({
    api: '/api/chat',
    body: {
      enrollmentId,
      courseId,
      currentModuleId: currentModule?.id,
      currentModuleTitle: currentModule?.title,
    },
    onFinish: (message) => {
      // Extract sources from the response metadata
      if ('sources' in message && Array.isArray(message.sources)) {
        setSources(message.sources as Source[])
      }
    },
    onError: (error) => {
      console.error('[AiTutor] Chat error:', error)
    },
  })

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // Context-aware quick prompts
  const getContextualPrompts = () => {
    if (!currentModule) return QUICK_PROMPTS

    return [
      `Explain "${currentModule.title}" simply`,
      'What are the key concepts here?',
      'How does this connect to yoga philosophy?',
      'Give me a practice exercise',
    ]
  }

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center">
              <span className="text-white text-lg">🕉️</span>
            </div>
            <div>
              <h3 className="font-semibold text-gray-900">Ask Akasha</h3>
              <p className="text-xs text-gray-500">Your AI Yoga Tutor</p>
            </div>
          </div>

          <button
            onClick={() => setSources([])}
            className="p-2 hover:bg-gray-100 rounded-lg transition"
            title="Clear chat"
          >
            <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        </div>

        {/* Current Context Indicator */}
        {currentModule && (
          <div className="mt-3 px-3 py-2 bg-purple-50 rounded-lg">
            <p className="text-xs text-purple-700">
              📖 Context: {currentModule.title}
            </p>
          </div>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-purple-100 flex items-center justify-center">
              <span className="text-3xl">🧘</span>
            </div>
            <h4 className="font-medium text-gray-900 mb-2">Welcome, Yogi!</h4>
            <p className="text-sm text-gray-500 mb-4">
              Ask me anything about your course, yoga philosophy, or practice.
            </p>

            {/* Quick Prompts */}
            <div className="flex flex-wrap gap-2 justify-center">
              {getContextualPrompts().map((prompt, index) => (
                <button
                  key={index}
                  onClick={() => {
                    // Set input and submit
                    const formEvent = new Event('submit', { bubbles: true, cancelable: true })
                    const inputElement = document.querySelector('textarea[name="prompt"]') as HTMLTextAreaElement
                    if (inputElement) {
                      inputElement.value = prompt
                      inputElement.dispatchEvent(new Event('input', { bubbles: true }))
                    }
                  }}
                  className="px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-full transition"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <MessageBubble
                key={message.id}
                message={message}
                sources={message.role === 'assistant' ? sources : undefined}
              />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}

        {/* Loading indicator */}
        {isLoading && (
          <div className="flex items-center gap-2 text-gray-500">
            <div className="w-5 h-5 border-2 border-purple-200 border-t-purple-600 rounded-full animate-spin" />
            <span className="text-sm">Akasha is thinking...</span>
          </div>
        )}
      </div>

      {/* Sources Panel */}
      {sources.length > 0 && (
        <div className="px-4 py-3 bg-gray-50 border-t border-gray-200">
          <p className="text-xs font-medium text-gray-500 mb-2">📚 Sources</p>
          <div className="flex flex-wrap gap-2">
            {sources.slice(0, 3).map((source) => (
              <span
                key={source.id}
                className="px-2 py-1 bg-white border border-gray-200 rounded text-xs text-gray-600"
              >
                {source.title}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSubmit} className="p-4 border-t border-gray-200">
        <div className="flex gap-2">
          <input
            name="prompt"
            value={input}
            onChange={handleInputChange}
            placeholder="Ask about yoga, philosophy, or your course..."
            disabled={isLoading}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-purple-500 disabled:bg-gray-100"
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          </button>
        </div>

        {/* Disclaimer */}
        <p className="text-xs text-gray-400 mt-2">
          AI responses are based on course materials. For personal guidance, consult your instructor.
        </p>
      </form>
    </div>
  )
}

// ============================================
// MESSAGE BUBBLE COMPONENT
// ============================================

function MessageBubble({
  message,
  sources,
}: {
  message: { role: string; content: string }
  sources?: Source[]
}) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 ${
          isUser
            ? 'bg-purple-600 text-white'
            : 'bg-gray-100 text-gray-900'
        }`}
      >
        <p className="text-sm whitespace-pre-wrap">{message.content}</p>

        {/* Sources citation */}
        {!isUser && sources && sources.length > 0 && (
          <div className="mt-3 pt-3 border-t border-gray-200">
            <p className="text-xs text-gray-500 mb-1">Referenced:</p>
            {sources.map((source, index) => (
              <div key={index} className="text-xs text-gray-600 flex items-center gap-1">
                <span>📄</span>
                <span>{source.title}</span>
                <span className="text-gray-400">
                  ({Math.round(source.similarity * 100)}% match)
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ============================================
// COLLAPSED VERSION (for sidebar toggle)
// ============================================

export function AiTutorCollapsed({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="fixed right-4 bottom-4 w-14 h-14 rounded-full bg-gradient-to-br from-purple-600 to-indigo-600 shadow-lg flex items-center justify-center text-white hover:scale-105 transition-transform z-50"
    >
      <span className="text-2xl">🕉️</span>
    </button>
  )
}
