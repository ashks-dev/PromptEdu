import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Link } from 'react-router-dom'
import HistoryPanel from '../components/HistoryPanel'
import usePersistentHistory, {
  createHistoryId,
} from '../hooks/usePersistentHistory'

const EVALUATION_HISTORY_KEY = 'promptedu_evaluation_history'

function isValidEvaluationEntry(entry) {
  return (
    typeof entry.id === 'string' &&
    typeof entry.question === 'string' &&
    typeof entry.referenceAnswer === 'string' &&
    typeof entry.aiAnswer === 'string' &&
    ['accuracy', 'relevance', 'completeness'].every(
      (field) =>
        typeof entry[field] === 'number' &&
        Number.isFinite(entry[field]) &&
        entry[field] >= 0 &&
        entry[field] <= 10
    ) &&
    ['Low', 'Medium', 'High'].includes(entry.hallucinationRisk) &&
    typeof entry.feedback === 'string' &&
    Number.isFinite(entry.createdAt)
  )
}

function Evaluation() {
  const [question, setQuestion] = useState('')
  const [referenceAnswer, setReferenceAnswer] = useState('')
  const [aiAnswer, setAiAnswer] = useState('')
  const [evaluation, setEvaluation] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [history, setHistory] = usePersistentHistory(
    EVALUATION_HISTORY_KEY,
    isValidEvaluationEntry
  )

  const evaluateResponse = async (event) => {
    event.preventDefault()

    if (!question.trim() || !referenceAnswer.trim() || !aiAnswer.trim()) {
      setError('Enter the question, reference answer, and AI answer.')
      return
    }

    setLoading(true)
    setError('')
    setEvaluation(null)

    try {
      const response = await fetch('http://localhost:5000/api/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question, referenceAnswer, aiAnswer }),
      })

      if (!response.ok) {
        const errorText = await response.text()
        const contentType = response.headers.get('content-type') || ''
        let errorMessage = `Evaluation request failed (HTTP ${response.status}).`

        if (contentType.includes('application/json')) {
          try {
            const errorData = JSON.parse(errorText)
            errorMessage = errorData.error || errorMessage
          } catch {
            errorMessage = `Evaluation request failed (HTTP ${response.status}).`
          }
        } else if (/<!doctype\s+html|<html\b/i.test(errorText)) {
          errorMessage = `The evaluation endpoint returned an HTML error page (HTTP ${response.status}). Make sure the backend with POST /api/evaluate is running at http://localhost:5000.`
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
            'The evaluation endpoint returned an HTML page instead of JSON. Make sure the backend is running at http://localhost:5000.'
          )
        }
        throw new Error('The evaluation endpoint did not return JSON.')
      }

      let data
      try {
        data = await response.json()
      } catch {
        throw new Error('The evaluation endpoint returned invalid JSON.')
      }

      const feedback =
        typeof data?.feedback === 'string'
          ? data.feedback
          : typeof data?.explanation === 'string'
            ? data.explanation
            : ''

      if (
        !data ||
        ![data.accuracy, data.relevance, data.completeness].every(
          (score) =>
            typeof score === 'number' &&
            Number.isFinite(score) &&
            score >= 0 &&
            score <= 10
        ) ||
        !['Low', 'Medium', 'High'].includes(data.hallucinationRisk) ||
        !feedback.trim()
      ) {
        throw new Error(
          'Evaluation response is missing valid scores, hallucination risk, or feedback.'
        )
      }

      const completedEvaluation = { ...data, feedback: feedback.trim() }
      setEvaluation(completedEvaluation)
      setHistory((previousHistory) => [
        {
          id: createHistoryId(),
          question,
          referenceAnswer,
          aiAnswer,
          accuracy: completedEvaluation.accuracy,
          relevance: completedEvaluation.relevance,
          completeness: completedEvaluation.completeness,
          hallucinationRisk: completedEvaluation.hallucinationRisk,
          feedback: completedEvaluation.feedback,
          createdAt: Date.now(),
        },
        ...previousHistory,
      ])
    } catch (requestError) {
      setError(requestError.message || 'Unable to evaluate the response.')
    } finally {
      setLoading(false)
    }
  }

  const scores = evaluation
    ? [
        ['Accuracy', evaluation.accuracy],
        ['Relevance', evaluation.relevance],
        ['Completeness', evaluation.completeness],
      ]
    : []

  const openHistory = (historyId) => {
    const entry = history.find((item) => item.id === historyId)
    if (!entry) return

    setQuestion(entry.question)
    setReferenceAnswer(entry.referenceAnswer)
    setAiAnswer(entry.aiAnswer)
    setEvaluation({
      accuracy: entry.accuracy,
      relevance: entry.relevance,
      completeness: entry.completeness,
      hallucinationRisk: entry.hallucinationRisk,
      feedback: entry.feedback,
    })
    setError('')
  }

  const deleteHistory = (historyId) => {
    setHistory((previousHistory) =>
      previousHistory.filter((item) => item.id !== historyId)
    )
  }

  const clearHistory = () => {
    if (!window.confirm('Clear all evaluation history?')) return
    setHistory([])
  }

  const startNew = () => {
    setQuestion('')
    setReferenceAnswer('')
    setAiAnswer('')
    setEvaluation(null)
    setError('')
  }

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-white sm:p-8">
      <HistoryPanel
        items={history.map((item) => ({
          ...item,
          title: item.question,
          detail: `Accuracy ${item.accuracy}/10 · ${item.hallucinationRisk} risk`,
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
          <p className="text-sm font-medium text-cyan-400">QUALITY CHECK</p>
          <h1 className="mt-2 text-3xl font-bold">AI Evaluation</h1>
          <p className="mt-2 text-slate-400">
            Compare an AI response with a reference answer across key quality
            measures.
          </p>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
          <form onSubmit={evaluateResponse} className="space-y-5">
            <div>
              <label
                htmlFor="evaluation-question"
                className="mb-2 block text-sm font-medium text-slate-200"
              >
                Question
              </label>
              <textarea
                id="evaluation-question"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                rows={3}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400"
              />
            </div>

            <div>
              <label
                htmlFor="reference-answer"
                className="mb-2 block text-sm font-medium text-slate-200"
              >
                Expected / Reference Answer
              </label>
              <textarea
                id="reference-answer"
                value={referenceAnswer}
                onChange={(event) => setReferenceAnswer(event.target.value)}
                rows={4}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400"
              />
            </div>

            <div>
              <label
                htmlFor="ai-answer"
                className="mb-2 block text-sm font-medium text-slate-200"
              >
                AI Answer
              </label>
              <textarea
                id="ai-answer"
                value={aiAnswer}
                onChange={(event) => setAiAnswer(event.target.value)}
                rows={4}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Evaluating...' : 'Evaluate Response'}
            </button>
          </form>

          {loading && (
            <p className="mt-5 text-sm text-slate-400">
              Evaluating the response against the provided reference...
            </p>
          )}

          {error && (
            <p className="mt-5 rounded-lg border border-red-500/30 bg-red-950/40 px-4 py-3 text-sm text-red-300">
              {error}
            </p>
          )}

          {evaluation && (
            <section className="mt-6 rounded-xl border border-slate-700 bg-slate-950 p-5">
              <h2 className="text-lg font-semibold text-slate-100">
                Evaluation Results
              </h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {scores.map(([label, score]) => (
                  <div
                    key={label}
                    className="rounded-lg border border-slate-800 bg-slate-900 px-4 py-3"
                  >
                    <p className="text-sm text-slate-400">{label}</p>
                    <p className="mt-1 text-xl font-semibold text-cyan-300">
                      {score}/10
                    </p>
                  </div>
                ))}
                <div className="rounded-lg border border-slate-800 bg-slate-900 px-4 py-3">
                  <p className="text-sm text-slate-400">Hallucination Risk</p>
                  <p className="mt-1 text-xl font-semibold capitalize text-cyan-300">
                    {evaluation.hallucinationRisk}
                  </p>
                </div>
              </div>
              <div className="prose prose-invert mt-5 max-w-none text-sm text-slate-300">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {evaluation.feedback}
                </ReactMarkdown>
              </div>
            </section>
          )}
        </section>
        </div>
      </HistoryPanel>
    </main>
  )
}

export default Evaluation
