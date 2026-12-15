import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Link } from 'react-router-dom'
import HistoryPanel from '../components/HistoryPanel'
import usePersistentHistory, {
  createHistoryId,
} from '../hooks/usePersistentHistory'

const STUDY_HISTORY_KEY = 'promptedu_study_history'

function isValidStudyEntry(entry) {
  return (
    typeof entry.id === 'string' &&
    typeof entry.question === 'string' &&
    typeof entry.answer === 'string' &&
    typeof entry.mode === 'string' &&
    Number.isFinite(entry.createdAt)
  )
}

const modes = [
  'Beginner Explanation',
  'Exam Answer',
  'Detailed Explanation',
  'Example-Based Explanation',
]

function StudyAssistant() {
  const [question, setQuestion] = useState('')
  const [mode, setMode] = useState(modes[0])
  const [answer, setAnswer] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [history, setHistory] = usePersistentHistory(
    STUDY_HISTORY_KEY,
    isValidStudyEntry
  )

  const generateAnswer = async (event) => {
    event.preventDefault()

    if (!question.trim()) {
      setError('Enter a topic or question to continue.')
      return
    }

    setLoading(true)
    setError('')
    setAnswer('')

    try {
      const response = await fetch('http://localhost:5000/api/study', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, mode }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to generate an explanation.')
      }

      if (typeof data.answer !== 'string') {
        throw new Error('The server returned an invalid study response.')
      }

      setAnswer(data.answer)
      if (data.answer.trim()) {
        setHistory((previousHistory) => [
          {
            id: createHistoryId(),
            question: question.trim(),
            answer: data.answer,
            mode,
            createdAt: Date.now(),
          },
          ...previousHistory,
        ])
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to generate an explanation.')
    } finally {
      setLoading(false)
    }
  }

  const openHistory = (historyId) => {
    const entry = history.find((item) => item.id === historyId)
    if (!entry) return

    setQuestion(entry.question)
    setMode(entry.mode)
    setAnswer(entry.answer)
    setError('')
  }

  const deleteHistory = (historyId) => {
    setHistory((previousHistory) =>
      previousHistory.filter((item) => item.id !== historyId)
    )
  }

  const clearHistory = () => {
    if (!window.confirm('Clear all Study Assistant history?')) return
    setHistory([])
  }

  const startNew = () => {
    setQuestion('')
    setMode(modes[0])
    setAnswer('')
    setError('')
  }

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-white sm:p-8">
      <HistoryPanel
        items={history.map((item) => ({
          ...item,
          title: item.question,
          detail: item.mode,
        }))}
        onOpen={openHistory}
        onDelete={deleteHistory}
        onClear={clearHistory}
        onNew={startNew}
        newDisabled={loading}
      >
        <div className="mx-auto max-w-4xl">
        <Link
          to="/"
          className="text-sm font-medium text-cyan-400 hover:text-cyan-300"
        >
          ← Back to Dashboard
        </Link>

        <header className="mb-8 mt-6">
          <p className="text-sm font-medium text-cyan-400">LEARN YOUR WAY</p>
          <h1 className="mt-2 text-3xl font-bold">Study Assistant</h1>
          <p className="mt-2 text-slate-400">
            Get an explanation tailored to your topic and learning style.
          </p>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <form onSubmit={generateAnswer} className="space-y-5">
            <div>
              <label
                htmlFor="study-question"
                className="mb-2 block text-sm font-medium text-slate-200"
              >
                Topic or question
              </label>
              <textarea
                id="study-question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="What is normalization in DBMS?"
                rows={4}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400"
              />
            </div>

            <div>
              <label
                htmlFor="study-mode"
                className="mb-2 block text-sm font-medium text-slate-200"
              >
                Explanation mode
              </label>
              <select
                id="study-mode"
                value={mode}
                onChange={(event) => setMode(event.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-cyan-400 sm:max-w-sm"
              >
                {modes.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Generating...' : 'Generate'}
            </button>
          </form>

          {loading && (
            <p className="mt-5 text-sm text-slate-400">
              Preparing your explanation...
            </p>
          )}

          {error && (
            <p className="mt-5 rounded-lg border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-300">
              {error}
            </p>
          )}

          {answer && (
            <article className="prose prose-invert mt-6 max-w-none rounded-xl border border-slate-700 bg-slate-950 p-5 text-slate-200">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {answer}
              </ReactMarkdown>
            </article>
          )}
        </section>
        </div>
      </HistoryPanel>
    </main>
  )
}

export default StudyAssistant
