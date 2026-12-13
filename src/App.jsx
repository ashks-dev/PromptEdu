import { Routes, Route, Link } from 'react-router-dom'
import StudentHelpdesk from './pages/StudentHelpdesk'
function Dashboard() {
  return (
    <div className="min-h-screen bg-slate-950 text-white">

      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-screen w-64 border-r border-slate-800 bg-slate-900 p-6">

        <div className="mb-10">
          <h1 className="text-2xl font-bold text-cyan-400">
            PromptEdu
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            AI Student Assistant
          </p>
        </div>

        <nav className="space-y-2">

          <button className="w-full rounded-lg bg-cyan-500/10 px-4 py-3 text-left text-cyan-400">
            🏠 Dashboard
          </button>

         <Link
  to="/helpdesk"
  className="block w-full rounded-lg px-4 py-3 text-left text-slate-300 hover:bg-slate-800"
>
  💬 Student Helpdesk
</Link>

          <button className="w-full rounded-lg px-4 py-3 text-left text-slate-300 hover:bg-slate-800">
            🧠 Study Assistant
          </button>

          <button className="w-full rounded-lg px-4 py-3 text-left text-slate-300 hover:bg-slate-800">
            📝 Summarizer & Quiz
          </button>

          <button className="w-full rounded-lg px-4 py-3 text-left text-slate-300 hover:bg-slate-800">
            🔬 Prompt Lab
          </button>

          <button className="w-full rounded-lg px-4 py-3 text-left text-slate-300 hover:bg-slate-800">
            📊 Evaluation
          </button>

        </nav>

      </aside>


      {/* Main Content */}
      <main className="ml-64 min-h-screen p-8">

        {/* Header */}
        <header className="mb-10 flex items-center justify-between">

          <div>
            <p className="text-sm text-slate-400">
              Welcome back 👋
            </p>

            <h2 className="mt-1 text-3xl font-bold">
              Student AI Dashboard
            </h2>
          </div>

          <div className="rounded-full border border-slate-700 bg-slate-900 px-4 py-2 text-sm">
            AI Assistant ●
          </div>

        </header>


        {/* Hero */}
        <section className="mb-8 rounded-2xl border border-cyan-500/20 bg-gradient-to-r from-cyan-500/10 to-blue-500/10 p-8">

          <p className="mb-2 text-sm font-medium text-cyan-400">
            PROMPT-ENGINEERED LEARNING
          </p>

          <h3 className="max-w-2xl text-3xl font-bold">
            Learn smarter with an AI assistant designed for students.
          </h3>

          <p className="mt-4 max-w-2xl text-slate-400">
            Get college information, understand difficult concepts,
            summarize notes, generate quizzes, and experiment with
            different prompt engineering strategies.
          </p>

          <button className="mt-6 rounded-lg bg-cyan-500 px-5 py-3 font-semibold text-slate-950 hover:bg-cyan-400">
            Ask AI Assistant →
          </button>

        </section>


        {/* Feature Cards */}
        <section className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 hover:border-cyan-500/40">
            <div className="mb-4 text-3xl">💬</div>

            <h4 className="text-xl font-semibold">
              Student Helpdesk
            </h4>

            <p className="mt-2 text-sm text-slate-400">
              Ask questions about college procedures,
              academics, exams and student services.
            </p>

            <Link
  to="/helpdesk"
  className="mt-5 inline-block text-sm font-medium text-cyan-400"
>
  Open Helpdesk →
</Link>
          </div>


          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 hover:border-cyan-500/40">
            <div className="mb-4 text-3xl">🧠</div>

            <h4 className="text-xl font-semibold">
              Study Assistant
            </h4>

            <p className="mt-2 text-sm text-slate-400">
              Explain concepts in beginner, exam,
              example and interview modes.
            </p>

            <button className="mt-5 text-sm font-medium text-cyan-400">
              Start Learning →
            </button>
          </div>


          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 hover:border-cyan-500/40">
            <div className="mb-4 text-3xl">📝</div>

            <h4 className="text-xl font-semibold">
              Summarizer & Quiz
            </h4>

            <p className="mt-2 text-sm text-slate-400">
              Turn your notes into summaries,
              questions and practice quizzes.
            </p>

            <button className="mt-5 text-sm font-medium text-cyan-400">
              Try It →
            </button>
          </div>


          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 hover:border-cyan-500/40">
            <div className="mb-4 text-3xl">🔬</div>

            <h4 className="text-xl font-semibold">
              Prompt Engineering Lab
            </h4>

            <p className="mt-2 text-sm text-slate-400">
              Compare zero-shot, few-shot, role-based
              and structured prompting.
            </p>

            <button className="mt-5 text-sm font-medium text-cyan-400">
              Open Prompt Lab →
            </button>
          </div>


          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 hover:border-cyan-500/40">
            <div className="mb-4 text-3xl">📊</div>

            <h4 className="text-xl font-semibold">
              AI Evaluation
            </h4>

            <p className="mt-2 text-sm text-slate-400">
              Evaluate accuracy, relevance,
              completeness and hallucination.
            </p>

            <button className="mt-5 text-sm font-medium text-cyan-400">
              View Evaluation →
            </button>
          </div>


          <div className="rounded-xl border border-slate-800 bg-slate-900 p-6 hover:border-cyan-500/40">
            <div className="mb-4 text-3xl">✨</div>

            <h4 className="text-xl font-semibold">
              Prompt Optimizer
            </h4>

            <p className="mt-2 text-sm text-slate-400">
              Transform simple questions into
              optimized prompts for better AI responses.
            </p>

            <button className="mt-5 text-sm font-medium text-cyan-400">
              Optimize Prompt →
            </button>
          </div>

        </section>

      </main>

    </div>
  )
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/helpdesk" element={<StudentHelpdesk />} />
    </Routes>
  )
}

export default App