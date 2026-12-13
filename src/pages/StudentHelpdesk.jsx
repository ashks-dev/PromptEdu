import { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
function StudentHelpdesk() {
  const [question, setQuestion] = useState('')
  const [messages, setMessages] = useState([])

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