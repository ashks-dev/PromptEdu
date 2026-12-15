import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Link } from 'react-router-dom'
import HistoryPanel from '../components/HistoryPanel'
import usePersistentHistory, {
  createHistoryId,
} from '../hooks/usePersistentHistory'

const SUMMARIZER_HISTORY_KEY = 'promptedu_summarizer_history'

function isValidSummarizerEntry(entry) {
  return (
    typeof entry.id === 'string' &&
    ['summarize', 'quiz'].includes(entry.mode) &&
    typeof entry.input === 'string' &&
    typeof entry.result === 'string' &&
    Number.isFinite(entry.createdAt)
  )
}

function SummarizerQuiz() {
  const [mode, setMode] = useState('summarize')
  const [text, setText] = useState('')
  const [count, setCount] = useState(5)
  const [result, setResult] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [history, setHistory] = usePersistentHistory(
    SUMMARIZER_HISTORY_KEY,
    isValidSummarizerEntry
  )

  const generateResult = async (event) => {
    event.preventDefault()

    if (!text.trim()) {
      setError('Paste study material to continue.')
      return
    }

    setLoading(true)
    setError('')
    setResult('')

    try {
      const isSummarizer = mode === 'summarize'
      const response = await fetch(
        `http://localhost:5000/api/${isSummarizer ? 'summarize' : 'quiz'}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            isSummarizer ? { text } : { text, count: Number(count) }
          ),
        }
      )
      if (!response.ok) {
        const errorText = await response.text()
        const contentType = response.headers.get('content-type') || ''
        let errorMessage = `Request failed (HTTP ${response.status}).`

        if (contentType.includes('application/json')) {
          try {
            const errorData = JSON.parse(errorText)
            errorMessage = errorData.error || errorMessage
          } catch {
            errorMessage = `Server returned an invalid response (${response.status}).`
          }
        } else if (/<!doctype\s+html|<html\b/i.test(errorText)) {
          errorMessage = `The study service returned an HTML error page (HTTP ${response.status}). Make sure the backend is running at http://localhost:5000.`
        } else if (errorText.trim()) {
          errorMessage = errorText.trim().slice(0, 500)
        }

        throw new Error(errorMessage)
      }

      const contentType = response.headers.get('content-type') || ''
      if (!contentType.includes('application/json')) {
        const responseText = await response.text()
        if (/<!doctype\s+html|<html\b/i.test(responseText)) {
          throw new Error(
            'The study service returned an HTML page instead of JSON. Make sure the backend is running at http://localhost:5000.'
          )
        }
        throw new Error('The study service did not return JSON.')
      }

      let data
      try {
        data = await response.json()
      } catch {
        throw new Error(`Server returned invalid JSON (${response.status}).`)
      }

      const output = isSummarizer ? data.summary : data.quiz
      if (typeof output !== 'string') {
        throw new Error('The server returned an invalid result.')
      }

      setResult(output)
      if (output.trim()) {
        setHistory((previousHistory) => [
          {
            id: createHistoryId(),
            mode,
            input: text,
            result: output,
            count: Number(count),
            createdAt: Date.now(),
          },
          ...previousHistory,
        ])
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to process the study material.')
    } finally {
      setLoading(false)
    }
  }

  const openHistory = (historyId) => {
    const entry = history.find((item) => item.id === historyId)
    if (!entry) return

    setMode(entry.mode)
    setText(entry.input)
    if (Number.isFinite(entry.count)) setCount(entry.count)
    setResult(entry.result)
    setError('')
  }

  const deleteHistory = (historyId) => {
    setHistory((previousHistory) =>
      previousHistory.filter((item) => item.id !== historyId)
    )
  }

  const clearHistory = () => {
    if (!window.confirm('Clear all Summarizer & Quiz history?')) return
    setHistory([])
  }

  const startNew = () => {
    setMode('summarize')
    setText('')
    setCount(5)
    setResult('')
    setError('')
  }

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-white sm:p-8">
      <HistoryPanel
        items={history.map((item) => ({
          ...item,
          title: `${item.mode === 'summarize' ? 'Summary' : 'Quiz'}: ${item.input}`,
          detail:
            item.mode === 'summarize'
              ? 'Summary'
              : `Quiz · ${item.count} questions`,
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
          <p className="text-sm font-medium text-cyan-400">STUDY TOOLS</p>
          <h1 className="mt-2 text-3xl font-bold">Summarizer &amp; Quiz</h1>
          <p className="mt-2 text-slate-400">
            Turn your notes into a focused summary or practice quiz.
          </p>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <div className="mb-6 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('summarize')
                setError('')
                setResult('')
              }}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                mode === 'summarize'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-700 text-slate-300 hover:border-cyan-400'
              }`}
            >
              Summarizer
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('quiz')
                setError('')
                setResult('')
              }}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                mode === 'quiz'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-700 text-slate-300 hover:border-cyan-400'
              }`}
            >
              Quiz Generator
            </button>
          </div>

          <form onSubmit={generateResult} className="space-y-5">
            <div>
              <label
                htmlFor="study-material"
                className="mb-2 block text-sm font-medium text-slate-200"
              >
                Study material
              </label>
              <textarea
                id="study-material"
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="Paste your notes or study text here..."
                rows={8}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400"
              />
            </div>

            {mode === 'quiz' && (
              <div>
                <label
                  htmlFor="question-count"
                  className="mb-2 block text-sm font-medium text-slate-200"
                >
                  Number of questions
                </label>
                <select
                  id="question-count"
                  value={count}
                  onChange={(event) => setCount(Number(event.target.value))}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none focus:border-cyan-400"
                >
                  <option value={5}>5 questions</option>
                  <option value={10}>10 questions</option>
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading
                ? 'Working...'
                : mode === 'summarize'
                  ? 'Summarize'
                  : 'Generate Quiz'}
            </button>
          </form>

          {loading && (
            <p className="mt-5 text-sm text-slate-400">
              Processing your study material...
            </p>
          )}

          {error && (
            <p className="mt-5 rounded-lg border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-300">
              {error}
            </p>
          )}

          {result && (
            <article className="prose prose-invert mt-6 max-w-none rounded-xl border border-slate-700 bg-slate-950 p-5 text-slate-200">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>
                {result}
              </ReactMarkdown>
            </article>
          )}
        </section>
        </div>
      </HistoryPanel>
    </main>
  )
}

export default SummarizerQuiz
