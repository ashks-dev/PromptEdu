import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Link } from 'react-router-dom'
import HistoryPanel from '../components/HistoryPanel'
import usePersistentHistory, {
  createHistoryId,
} from '../hooks/usePersistentHistory'

const strategies = [
  { id: 'zero-shot', label: 'Zero-Shot' },
  { id: 'role-based', label: 'Role-Based' },
  { id: 'few-shot', label: 'Few-Shot' },
  { id: 'structured', label: 'Structured Prompting' },
]

const PROMPTLAB_HISTORY_KEY = 'promptedu_promptlab_history'

function isValidPromptLabEntry(entry) {
  return (
    typeof entry.id === 'string' &&
    typeof entry.question === 'string' &&
    Array.isArray(entry.strategies) &&
    entry.strategies.length > 0 &&
    entry.strategies.every((strategy) =>
      strategies.some((option) => option.id === strategy)
    ) &&
    Array.isArray(entry.responses) &&
    entry.responses.length > 0 &&
    entry.responses.every(
      (item) =>
        item &&
        typeof item.strategy === 'string' &&
        typeof item.response === 'string'
    ) &&
    Number.isFinite(entry.createdAt)
  )
}

function PromptLab() {
  const [question, setQuestion] = useState('')
  const [selectedStrategies, setSelectedStrategies] = useState(
    strategies.map((strategy) => strategy.id)
  )
  const [responses, setResponses] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [history, setHistory] = usePersistentHistory(
    PROMPTLAB_HISTORY_KEY,
    isValidPromptLabEntry
  )

  const toggleStrategy = (strategyId) => {
    setSelectedStrategies((current) =>
      current.includes(strategyId)
        ? current.filter((strategy) => strategy !== strategyId)
        : [...current, strategyId]
    )
  }

  const comparePrompts = async (event) => {
    event.preventDefault()

    if (!question.trim()) {
      setError('Enter a question to compare prompt strategies.')
      return
    }
    if (selectedStrategies.length === 0) {
      setError('Select at least one prompting strategy.')
      return
    }

    setLoading(true)
    setError('')
    setResponses([])
    const submittedQuestion = question
    const submittedStrategies = [...selectedStrategies]

    try {
      const response = await fetch('http://localhost:5000/api/prompt-lab', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: submittedQuestion,
          strategies: submittedStrategies,
        }),
      })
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
          errorMessage = `The Prompt Lab service returned an HTML error page (HTTP ${response.status}). Make sure the backend is running at http://localhost:5000.`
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
            'The Prompt Lab service returned an HTML page instead of JSON. Make sure the backend is running at http://localhost:5000.'
          )
        }
        throw new Error('The Prompt Lab service did not return JSON.')
      }

      let data
      try {
        data = await response.json()
      } catch {
        throw new Error(`Server returned invalid JSON (${response.status}).`)
      }

      if (
        !Array.isArray(data.responses) ||
        !data.responses.every(
          (item) =>
            typeof item.strategy === 'string' &&
            typeof item.response === 'string'
        )
      ) {
        throw new Error('The server returned an invalid comparison.')
      }

      setResponses(data.responses)
      if (data.responses.length > 0) {
        setHistory((previousHistory) => [
          {
            id: createHistoryId(),
            question: submittedQuestion,
            strategies: submittedStrategies,
            responses: data.responses,
            createdAt: Date.now(),
          },
          ...previousHistory,
        ])
      }
    } catch (requestError) {
      setError(requestError.message || 'Unable to compare prompt strategies.')
    } finally {
      setLoading(false)
    }
  }

  const openHistory = (historyId) => {
    const entry = history.find((item) => item.id === historyId)
    if (!entry) return

    setQuestion(entry.question)
    setSelectedStrategies(entry.strategies)
    setResponses(entry.responses)
    setError('')
  }

  const deleteHistory = (historyId) => {
    setHistory((previousHistory) =>
      previousHistory.filter((item) => item.id !== historyId)
    )
  }

  const clearHistory = () => {
    if (!window.confirm('Clear all Prompt Lab history?')) return
    setHistory([])
  }

  const startNew = () => {
    setQuestion('')
    setSelectedStrategies(strategies.map((strategy) => strategy.id))
    setResponses([])
    setError('')
  }

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-white sm:p-8">
      <HistoryPanel
        items={history.map((item) => ({
          ...item,
          title: item.question,
          detail: item.strategies
            .map(
              (strategyId) =>
                strategies.find((strategy) => strategy.id === strategyId)
                  ?.label || strategyId
            )
            .join(', '),
        }))}
        onOpen={openHistory}
        onDelete={deleteHistory}
        onClear={clearHistory}
        onNew={startNew}
        newDisabled={loading}
      >
        <div className="mx-auto max-w-5xl">
        <Link
          to="/"
          className="text-sm font-medium text-cyan-400 hover:text-cyan-300"
        >
          ← Back to Dashboard
        </Link>

        <header className="mb-8 mt-6">
          <p className="text-sm font-medium text-cyan-400">
            PROMPT ENGINEERING
          </p>
          <h1 className="mt-2 text-3xl font-bold">Prompt Engineering Lab</h1>
          <p className="mt-2 max-w-2xl text-slate-400">
            Compare how different prompt strategies shape an AI response to
            the same question.
          </p>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <form onSubmit={comparePrompts} className="space-y-5">
            <div>
              <label
                htmlFor="prompt-question"
                className="mb-2 block text-sm font-medium text-slate-200"
              >
                Your question
              </label>
              <textarea
                id="prompt-question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Explain cloud computing."
                rows={4}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400"
              />
            </div>

            <fieldset>
              <legend className="mb-3 text-sm font-medium text-slate-200">
                Select strategies to compare
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                {strategies.map((strategy) => (
                  <label
                    key={strategy.id}
                    className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-slate-300 hover:border-cyan-500/50"
                  >
                    <input
                      type="checkbox"
                      checked={selectedStrategies.includes(strategy.id)}
                      onChange={() => toggleStrategy(strategy.id)}
                      className="accent-cyan-400"
                    />
                    {strategy.label}
                  </label>
                ))}
              </div>
            </fieldset>

            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Comparing...' : 'Compare Prompts'}
            </button>
          </form>

          {loading && (
            <p className="mt-5 text-sm text-slate-400">
              Generating a response for each selected strategy...
            </p>
          )}

          {error && (
            <p className="mt-5 rounded-lg border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-300">
              {error}
            </p>
          )}

          {responses.length > 0 && (
            <div className="mt-8 space-y-5">
              {responses.map((item) => {
                const strategy = strategies.find(
                  (option) => option.id === item.strategy
                )

                return (
                  <article
                    key={item.strategy}
                    className="rounded-xl border border-slate-700 bg-slate-950 p-5"
                  >
                    <h2 className="text-lg font-semibold text-cyan-300">
                      {strategy?.label || item.strategy}
                    </h2>
                    <p className="mb-3 mt-1 text-xs uppercase tracking-wide text-slate-500">
                      Strategy ↓ Generated Response
                    </p>
                    <div className="prose prose-invert max-w-none text-sm text-slate-200">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {item.response}
                      </ReactMarkdown>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>
        </div>
      </HistoryPanel>
    </main>
  )
}

export default PromptLab
