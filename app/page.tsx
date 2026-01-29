import Link from 'next/link'

export default function HomePage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-purple-50 to-indigo-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* Hero */}
        <div className="text-center mb-16">
          <div className="text-6xl mb-4">🕉️</div>
          <h1 className="text-5xl font-bold text-gray-900 mb-4">
            Akasha Yoga Academy
          </h1>
          <p className="text-xl text-gray-600 mb-8">
            Traditional Yoga for Modern Life
          </p>
          <div className="flex gap-4 justify-center">
            <Link
              href="/dashboard"
              className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition"
            >
              Student Portal
            </Link>
            <Link
              href="/admin/crm"
              className="px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
            >
              Admin CRM
            </Link>
          </div>
        </div>

        {/* Status Cards */}
        <div className="grid md:grid-cols-3 gap-6 max-w-4xl mx-auto">
          <StatusCard
            title="Database"
            status="pending"
            description="PostgreSQL + pgvector"
          />
          <StatusCard
            title="Automation"
            status="pending"
            description="Inngest workflows"
          />
          <StatusCard
            title="AI Tutor"
            status="pending"
            description="RAG + Gemini 1.5 Pro"
          />
        </div>

        {/* Setup Instructions */}
        <div className="mt-16 max-w-2xl mx-auto bg-white rounded-xl shadow-sm p-8">
          <h2 className="text-xl font-semibold mb-4">Setup Required</h2>
          <ol className="space-y-3 text-gray-600">
            <li>1. Install dependencies: <code className="bg-gray-100 px-2 py-1 rounded">pnpm install</code></li>
            <li>2. Set up PostgreSQL and create database</li>
            <li>3. Copy <code className="bg-gray-100 px-2 py-1 rounded">.env.example</code> to <code className="bg-gray-100 px-2 py-1 rounded">.env.local</code></li>
            <li>4. Run <code className="bg-gray-100 px-2 py-1 rounded">pnpm db:push</code> to create tables</li>
            <li>5. Run <code className="bg-gray-100 px-2 py-1 rounded">pnpm db:seed</code> to add test data</li>
            <li>6. Start dev server: <code className="bg-gray-100 px-2 py-1 rounded">pnpm dev</code></li>
          </ol>
        </div>
      </div>
    </main>
  )
}

function StatusCard({
  title,
  status,
  description,
}: {
  title: string
  status: 'ok' | 'pending' | 'error'
  description: string
}) {
  const statusConfig = {
    ok: { bg: 'bg-green-100', text: 'text-green-700', icon: '✓' },
    pending: { bg: 'bg-yellow-100', text: 'text-yellow-700', icon: '○' },
    error: { bg: 'bg-red-100', text: 'text-red-700', icon: '✕' },
  }

  const config = statusConfig[status]

  return (
    <div className="bg-white rounded-xl shadow-sm p-6">
      <div className="flex items-center gap-3 mb-2">
        <span className={`w-8 h-8 rounded-full ${config.bg} ${config.text} flex items-center justify-center`}>
          {config.icon}
        </span>
        <h3 className="font-semibold">{title}</h3>
      </div>
      <p className="text-sm text-gray-500">{description}</p>
    </div>
  )
}
