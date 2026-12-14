import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

function StudentHelpdesk() {
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])

  const visualize = async (messageIndex, originalQuestion) => {
    setMessages((prev) =>
      prev.map((message, index) =>
        index === messageIndex
          ? {
              ...message,
              visualizationLoading: true,
              visualization: null,
              visualizationNotice: null,
              visualizationError: null,
            }
          : message
      )
    )

    try {
      const response = await fetch('http://localhost:5000/api/visualize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question: originalQuestion,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Unable to generate visualization.')
      }

      if (data.type === 'text' && typeof data.message === 'string') {
        setMessages((prev) =>
          prev.map((message, index) =>
            index === messageIndex
              ? {
                  ...message,
                  visualizationLoading: false,
                  visualizationNotice: data.message,
                }
              : message
          )
        )
        return
      }

      if (
        data.type !== 'chart' ||
        !['bar', 'line', 'pie'].includes(data.chartType) ||
        typeof data.title !== 'string' ||
        !Array.isArray(data.data) ||
        !data.data.every(
          (point) =>
            typeof point.label === 'string' &&
            typeof point.value === 'number' &&
            Number.isFinite(point.value)
        )
      ) {
        throw new Error('The server returned an invalid visualization.')
      }

      setMessages((prev) =>
        prev.map((message, index) =>
          index === messageIndex
            ? {
                ...message,
                visualizationLoading: false,
                visualization: data,
              }
            : message
        )
      )
    } catch (error) {
      setMessages((prev) =>
        prev.map((message, index) =>
          index === messageIndex
            ? {
                ...message,
                visualizationLoading: false,
                visualizationError:
                  error.message || 'Unable to generate visualization.',
              }
            : message
        )
      )
    }
  }

  const askAI = async () => {
  if (!question.trim()) return

  const currentQuestion = question

  const userMessage = {
    role: 'user',
    text: currentQuestion,
  }

  setMessages((prev) => [...prev, userMessage])
  setQuestion('')

  try {
    const response = await fetch('http://localhost:5000/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        question: currentQuestion,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Something went wrong')
    }

    const aiMessage = {
      role: 'ai',
      text: data.answer,
      originalQuestion: currentQuestion,
    }

    setMessages((prev) => [...prev, aiMessage])
  } catch (error) {
    console.error(error)
const errorMessage = {
  role: 'ai',
  text: `AI Error: ${error.message}`,
}
    setMessages((prev) => [...prev, errorMessage])
  }
}

  return (
    <div className="min-h-screen bg-slate-950 p-8 text-white">

      {/* Header */}
      <div className="mb-8">
        <p className="text-sm font-medium text-cyan-400">
          AI STUDENT SUPPORT
        </p>

        <h1 className="mt-2 text-3xl font-bold">
          Student Helpdesk
        </h1>

        <p className="mt-2 text-slate-400">
          Ask questions about college procedures, academics,
          exams and student services.
        </p>
      </div>


      {/* Chat Container */}
      <div className="mx-auto max-w-4xl">

        <div className="rounded-2xl border border-slate-800 bg-slate-900">

          {/* Messages */}
          <div className="min-h-[450px] space-y-5 p-6">

            {messages.length === 0 && (
              <div className="flex min-h-[380px] items-center justify-center text-center">

                <div>

                  <div className="mb-4 text-5xl">
                    🤖
                  </div>

                  <h2 className="text-xl font-semibold">
                    How can I help you?
                  </h2>

                  <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
                    Ask me about examinations, college procedures,
                    academic services or student-related information.
                  </p>

                </div>

              </div>
            )}


            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${
                  message.role === 'user'
                    ? 'justify-end'
                    : 'justify-start'
                }`}
              >

                <div
                  className={`max-w-[75%] rounded-2xl px-4 py-3 ${
                    message.role === 'user'
                      ? 'bg-cyan-500 text-slate-950'
                      : 'border border-slate-700 bg-slate-800 text-slate-200'
                  }`}
                >
                  <div className="text-sm">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
    {message.text}
  </ReactMarkdown>
                  </div>

                  {message.role === 'ai' && message.originalQuestion && (
                    <div className="mt-4">
                      <button
                        onClick={() => visualize(index, message.originalQuestion)}
                        disabled={message.visualizationLoading}
                        className="rounded-lg border border-cyan-500/40 px-3 py-2 text-xs font-medium text-cyan-300 hover:border-cyan-400 hover:text-cyan-200 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {message.visualizationLoading
                          ? 'Generating visualization...'
                          : '📊 Visualize'}
                      </button>

                      {message.visualizationLoading && (
                        <p className="mt-2 text-xs text-slate-400">
                          Generating visualization...
                        </p>
                      )}

                      {message.visualizationNotice && (
                        <p className="mt-3 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-slate-300">
                          {message.visualizationNotice}
                        </p>
                      )}

                      {message.visualizationError && (
                        <p className="mt-3 rounded-lg border border-red-500/30 bg-red-950/40 px-3 py-2 text-xs text-red-300">
                          {message.visualizationError}
                        </p>
                      )}

                      {message.visualization && (
                        <div className="mt-4 w-full min-w-0 rounded-xl border border-slate-700 bg-slate-900/70 p-3">
                          <h3 className="mb-3 text-sm font-semibold text-slate-100">
                            {message.visualization.title}
                          </h3>

                          <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                              {message.visualization.chartType === 'bar' ? (
                                <BarChart data={message.visualization.data}>
                                  <CartesianGrid
                                    strokeDasharray="3 3"
                                    stroke="#334155"
                                  />
                                  <XAxis
                                    dataKey="label"
                                    stroke="#94a3b8"
                                    tick={{ fontSize: 12 }}
                                  />
                                  <YAxis
                                    stroke="#94a3b8"
                                    tick={{ fontSize: 12 }}
                                  />
                                  <Tooltip
                                    contentStyle={{
                                      backgroundColor: '#0f172a',
                                      borderColor: '#334155',
                                      color: '#e2e8f0',
                                    }}
                                  />
                                  <Bar
                                    dataKey="value"
                                    fill="#22d3ee"
                                    radius={[4, 4, 0, 0]}
                                  />
                                </BarChart>
                              ) : message.visualization.chartType === 'line' ? (
                                <LineChart data={message.visualization.data}>
                                  <CartesianGrid
                                    strokeDasharray="3 3"
                                    stroke="#334155"
                                  />
                                  <XAxis
                                    dataKey="label"
                                    stroke="#94a3b8"
                                    tick={{ fontSize: 12 }}
                                  />
                                  <YAxis
                                    stroke="#94a3b8"
                                    tick={{ fontSize: 12 }}
                                  />
                                  <Tooltip
                                    contentStyle={{
                                      backgroundColor: '#0f172a',
                                      borderColor: '#334155',
                                      color: '#e2e8f0',
                                    }}
                                  />
                                  <Line
                                    type="monotone"
                                    dataKey="value"
                                    stroke="#22d3ee"
                                    strokeWidth={2}
                                  />
                                </LineChart>
                              ) : (
                                <PieChart>
                                  <Pie
                                    data={message.visualization.data}
                                    dataKey="value"
                                    nameKey="label"
                                    cx="50%"
                                    cy="50%"
                                    outerRadius={80}
                                    label={({ name, value }) =>
                                      `${name}: ${value}`
                                    }
                                  >
                                    {message.visualization.data.map(
                                      (point, pointIndex) => (
                                        <Cell
                                          key={`${point.label}-${pointIndex}`}
                                          fill={
                                            [
                                              '#22d3ee',
                                              '#818cf8',
                                              '#34d399',
                                              '#fbbf24',
                                              '#f472b6',
                                            ][pointIndex % 5]
                                          }
                                        />
                                      )
                                    )}
                                  </Pie>
                                  <Tooltip
                                    contentStyle={{
                                      backgroundColor: '#0f172a',
                                      borderColor: '#334155',
                                      color: '#e2e8f0',
                                    }}
                                  />
                                  <Legend
                                    wrapperStyle={{ fontSize: '12px' }}
                                  />
                                </PieChart>
                              )}
                            </ResponsiveContainer>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

              </div>
            ))}

          </div>


          {/* Suggested Questions */}
          <div className="border-t border-slate-800 px-6 py-4">

            <p className="mb-3 text-xs font-medium uppercase tracking-wide text-slate-500">
              Try asking
            </p>

            <div className="flex flex-wrap gap-2">

              <button
                onClick={() =>
                  setQuestion('How do I register for exams?')
                }
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:border-cyan-400 hover:text-cyan-400"
              >
                Exam registration
              </button>

              <button
                onClick={() =>
                  setQuestion('How can I apply for a bonafide certificate?')
                }
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:border-cyan-400 hover:text-cyan-400"
              >
                Bonafide certificate
              </button>

              <button
                onClick={() =>
                  setQuestion('What documents are required for a scholarship?')
                }
                className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:border-cyan-400 hover:text-cyan-400"
              >
                Scholarship
              </button>

            </div>

          </div>


          {/* Input */}
          <div className="border-t border-slate-800 p-4">

            <div className="flex gap-3">

              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    askAI()
                  }
                }}
                placeholder="Ask your question..."
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-cyan-400"
              />

              <button
                onClick={askAI}
                className="rounded-xl bg-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 hover:bg-cyan-400"
              >
                Ask AI
              </button>

            </div>

          </div>

        </div>

      </div>

    </div>
  )
}

export default StudentHelpdesk