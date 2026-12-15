import { useEffect, useState } from 'react'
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

const CHAT_HISTORY_KEY = 'promptedu-chat-history'

function loadChatHistory() {
  try {
    const storedHistory = window.localStorage.getItem(CHAT_HISTORY_KEY)
    if (!storedHistory) return []

    const parsedHistory = JSON.parse(storedHistory)
    if (!Array.isArray(parsedHistory)) return []

    return parsedHistory
      .filter(
        (conversation) =>
          conversation &&
          typeof conversation.id === 'string' &&
          typeof conversation.title === 'string' &&
          Array.isArray(conversation.messages)
      )
      .map((conversation) => ({
        id: conversation.id,
        title: conversation.title,
        messages: conversation.messages
          .filter(
            (message) =>
              message &&
              ['user', 'ai'].includes(message.role) &&
              typeof message.text === 'string'
          )
          .map((message, index) => ({
            id:
              typeof message.id === 'string'
                ? message.id
                : `${conversation.id}-${index}`,
            role: message.role,
            text: message.text,
            ...(typeof message.originalQuestion === 'string'
              ? { originalQuestion: message.originalQuestion }
              : {}),
            ...(typeof message.task === 'string'
              ? { task: message.task }
              : {}),
            ...(typeof message.strategy === 'string'
              ? { strategy: message.strategy }
              : {}),
            ...(typeof message.refinedPrompt === 'string'
              ? { refinedPrompt: message.refinedPrompt }
              : {}),
          })),
        createdAt: Number.isFinite(conversation.createdAt)
          ? conversation.createdAt
          : Date.now(),
        updatedAt: Number.isFinite(conversation.updatedAt)
          ? conversation.updatedAt
          : Date.now(),
      }))
  } catch {
    return []
  }
}

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function getTimestamp() {
  return Date.now()
}

function createTitle(question) {
  const title = question.trim()
  return title.length > 60 ? `${title.slice(0, 57).trimEnd()}...` : title
}

function StudentHelpdesk() {
  const [question, setQuestion] = useState('')
  const [conversations, setConversations] = useState(loadChatHistory)
  const [currentConversationId, setCurrentConversationId] = useState(null)

  useEffect(() => {
    try {
      const historyToSave = conversations.map((conversation) => ({
        ...conversation,
        messages: conversation.messages.map(
          ({
            id,
            role,
            text,
            originalQuestion,
            task,
            strategy,
            refinedPrompt,
          }) => ({
            id,
            role,
            text,
            ...(originalQuestion ? { originalQuestion } : {}),
            ...(task ? { task } : {}),
            ...(strategy ? { strategy } : {}),
            ...(refinedPrompt ? { refinedPrompt } : {}),
          })
        ),
      }))
      window.localStorage.setItem(
        CHAT_HISTORY_KEY,
        JSON.stringify(historyToSave)
      )
    } catch {
      // Storage may be unavailable; the chat should still work in memory.
    }
  }, [conversations])

  const activeConversation = conversations.find(
    (conversation) => conversation.id === currentConversationId
  )
  const messages = activeConversation ? activeConversation.messages : []

  const updateMessage = (conversationId, messageId, updates) => {
    setConversations((previousConversations) =>
      previousConversations.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              messages: conversation.messages.map((message) =>
                message.id === messageId ? { ...message, ...updates } : message
              ),
            }
          : conversation
      )
    )
  }

  const visualize = async (messageIndex, originalQuestion) => {
    const conversationId = currentConversationId
    const message = messages[messageIndex]
    if (!conversationId || !message) return

    const messageId = message.id
    updateMessage(conversationId, messageId, {
      visualizationLoading: true,
      visualization: null,
      visualizationNotice: null,
      visualizationError: null,
    })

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
        updateMessage(conversationId, messageId, {
          visualizationLoading: false,
          visualizationNotice: data.message,
        })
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

      updateMessage(conversationId, messageId, {
        visualizationLoading: false,
        visualization: data,
      })
    } catch (error) {
      updateMessage(conversationId, messageId, {
        visualizationLoading: false,
        visualizationError:
          error.message || 'Unable to generate visualization.',
      })
    }
  }

  const askAI = async () => {
    if (!question.trim()) return

    const currentQuestion = question.trim()
    const userMessage = {
      id: createId(),
      role: 'user',
      text: currentQuestion,
    }
    let conversationId = currentConversationId

    if (activeConversation) {
      setConversations((previousConversations) =>
        previousConversations.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                messages: [...conversation.messages, userMessage],
                updatedAt: Date.now(),
              }
            : conversation
        )
      )
    } else {
      conversationId = createId()
      const now = getTimestamp()
      setConversations((previousConversations) => [
        {
          id: conversationId,
          title: createTitle(currentQuestion),
          messages: [userMessage],
          createdAt: now,
          updatedAt: now,
        },
        ...previousConversations,
      ])
      setCurrentConversationId(conversationId)
    }

    setQuestion('')

    try {
      const response = await fetch('http://localhost:5000/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          question: currentQuestion,
          messages: (activeConversation?.messages || []).map((message) => ({
            sender: message.role === 'ai' ? 'ai' : 'user',
            text: message.text,
          })),
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Something went wrong')
      }

      const aiMessage = {
        id: createId(),
        role: 'ai',
        text: data.answer,
        originalQuestion: currentQuestion,
        ...(typeof data.task === 'string' ? { task: data.task } : {}),
        ...(typeof data.strategy === 'string'
          ? { strategy: data.strategy }
          : {}),
        ...(typeof data.refinedPrompt === 'string'
          ? { refinedPrompt: data.refinedPrompt }
          : {}),
      }

      setConversations((previousConversations) =>
        previousConversations.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                messages: [...conversation.messages, aiMessage],
                updatedAt: Date.now(),
              }
            : conversation
        )
      )
    } catch (error) {
      console.error(error)
      const errorMessage = {
        id: createId(),
        role: 'ai',
        text: `AI Error: ${error.message}`,
      }
      setConversations((previousConversations) =>
        previousConversations.map((conversation) =>
          conversation.id === conversationId
            ? {
                ...conversation,
                messages: [...conversation.messages, errorMessage],
                updatedAt: Date.now(),
              }
            : conversation
        )
      )
    }
  }

  const startNewChat = () => {
    setCurrentConversationId(null)
    setQuestion('')
  }

  const deleteConversation = (conversationId) => {
    if (!window.confirm('Delete this conversation?')) return
    setConversations((previousConversations) =>
      previousConversations.filter(
        (conversation) => conversation.id !== conversationId
      )
    )
    if (currentConversationId === conversationId) {
      setCurrentConversationId(null)
    }
  }

  const clearHistory = () => {
    if (!window.confirm('Clear all chat history? This cannot be undone.')) return
    setConversations([])
    setCurrentConversationId(null)
    setQuestion('')
  }

  return (
    <div className="min-h-screen bg-slate-950 p-4 text-white md:p-8">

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
      <div className="mx-auto grid max-w-6xl gap-4 md:grid-cols-[240px_minmax(0,1fr)]">

        <aside className="h-fit rounded-2xl border border-slate-800 bg-slate-900 p-4">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-semibold">Chat History</h2>
            <button
              onClick={startNewChat}
              className="shrink-0 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              New Chat
            </button>
          </div>

          {conversations.length > 0 ? (
            <div className="max-h-64 space-y-2 overflow-y-auto md:max-h-[calc(100vh-260px)]">
              {conversations.map((conversation) => (
                <div
                  key={conversation.id}
                  className={`flex items-center gap-1 rounded-lg border px-2 ${
                    conversation.id === currentConversationId
                      ? 'border-cyan-500/50 bg-cyan-500/10'
                      : 'border-transparent hover:bg-slate-800'
                  }`}
                >
                  <button
                    onClick={() => {
                      setCurrentConversationId(conversation.id)
                      setQuestion('')
                    }}
                    className="min-w-0 flex-1 truncate py-3 text-left text-sm text-slate-300"
                    title={conversation.title}
                  >
                    {conversation.title}
                  </button>
                  <button
                    onClick={() => deleteConversation(conversation.id)}
                    aria-label={`Delete ${conversation.title}`}
                    title="Delete conversation"
                    className="rounded px-2 py-1 text-slate-500 hover:bg-red-500/10 hover:text-red-300"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-2 text-sm text-slate-500">No saved chats yet.</p>
          )}

          {conversations.length > 0 && (
            <button
              onClick={clearHistory}
              className="mt-4 text-xs text-red-300 hover:text-red-200"
            >
              Clear all history
            </button>
          )}
        </aside>

        <div className="min-w-0 rounded-2xl border border-slate-800 bg-slate-900">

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
                key={message.id}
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

                  {message.role === 'ai' &&
                    message.task &&
                    message.strategy &&
                    message.refinedPrompt && (
                      <details className="mt-3 border-t border-slate-700 pt-2 text-xs">
                        <summary className="cursor-pointer text-cyan-300 hover:text-cyan-200">
                          ✨ Prompt refined
                        </summary>
                        <div className="mt-2 space-y-1 text-slate-400">
                          <p>
                            <span className="font-medium text-slate-300">
                              Task:
                            </span>{' '}
                            {message.task}
                          </p>
                          <p>
                            <span className="font-medium text-slate-300">
                              Strategy:
                            </span>{' '}
                            {message.strategy}
                          </p>
                          <p className="break-words whitespace-pre-wrap text-slate-300">
                            {message.refinedPrompt}
                          </p>
                        </div>
                      </details>
                    )}

                  {message.role === 'ai' && message.originalQuestion && (
                    <div className="mt-4">
                      <button
                        onClick={() =>
                          visualize(index, message.originalQuestion)
                        }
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