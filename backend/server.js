const express = require('express')
const cors = require('cors')
require('dotenv').config()

const app = express()

app.use(cors())
app.use(express.json())

app.get('/', (req, res) => {
  res.json({
    message: 'PromptEdu backend is running!'
  })
})

app.post('/api/chat', async (req, res) => {
  try {
    const { question, messages } = req.body || {}

    if (typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({
        error: 'Question is required'
      })
    }

    const historyMessages = Array.isArray(messages)
      ? messages
          .filter(
            (message) =>
              message &&
              typeof message === 'object' &&
              ['user', 'ai'].includes(message.sender) &&
              typeof message.text === 'string' &&
              message.text.trim()
          )
          .slice(-20)
          .map((message) => ({
            role: message.sender === 'ai' ? 'assistant' : 'user',
            content: message.text,
          }))
      : []

    const systemPrompt =
      "You are PromptEdu, a helpful AI student assistant. Give clear, simple and accurate answers. Always structure your responses for easy reading. Use a short heading when appropriate, followed by bullet points or numbered steps. Keep paragraphs short. Avoid unnecessary tables unless they make the information clearer. Do not use HTML tags. Use conversation history to resolve references such as it, this, or that before refining the latest question. For the latest question, identify its student task, choose a suitable prompt-engineering strategy, create a clearer refined prompt without changing the student's intent or adding unsupported details, and answer by following that refined prompt. Use step-by-step instructions only when useful, and do not provide hidden chain-of-thought. Return only valid JSON with exactly these string fields: task, strategy, refinedPrompt, answer."
    let responseData

    try {
      const content = await requestGroq([
        { role: 'system', content: systemPrompt },
        ...historyMessages,
        { role: 'user', content: question.trim() },
      ])
      const jsonContent = content
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim()
      const refinedResponse = JSON.parse(jsonContent)

      if (
        ['task', 'strategy', 'refinedPrompt', 'answer'].every(
          (field) =>
            typeof refinedResponse[field] === 'string' &&
            refinedResponse[field].trim()
        )
      ) {
        responseData = {
          answer: refinedResponse.answer.trim(),
          task: refinedResponse.task.trim(),
          strategy: refinedResponse.strategy.trim(),
          refinedPrompt: refinedResponse.refinedPrompt.trim(),
        }
      }
    } catch {
      console.warn('Prompt refinement failed; using the original question.')
    }

    if (!responseData) {
      responseData = {
        answer: await requestGroq([
          {
            role: 'system',
            content:
              'You are PromptEdu, a helpful AI student assistant. Give clear, simple and accurate answers. Always structure your responses for easy reading. Use a short heading when appropriate, followed by bullet points or numbered steps. Keep paragraphs short. Avoid unnecessary tables unless they make the information clearer. Do not use HTML tags. When a user asks a follow-up that refers to earlier content (such as it, its, this, that, they, them, above, or a previous answer), use the conversation history to resolve the reference whenever reasonably possible. Answer directly without asking for clarification when the reference can be reasonably resolved; ask a concise clarification only when the conversation does not provide enough context.',
          },
          ...historyMessages,
          { role: 'user', content: question.trim() },
        ]),
      }
    }

    return res.json(responseData)
  } catch (error) {
    return handleNewEndpointError(res, error, 'Chat')
  }
})

app.post('/api/visualize', async (req, res) => {
  try {
    const { question } = req.body

    if (typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({
        error: 'Question is required'
      })
    }

    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-20b',
          messages: [
            {
              role: 'system',
              content:
                'Decide whether the user question contains meaningful quantitative data suitable for a chart. Return only valid JSON with no markdown. For unsuitable data, return exactly {"type":"text","message":"This question is not suitable for a quantitative chart."}. For suitable data, return {"type":"chart","chartType":"bar"|"line"|"pie","title":"...","data":[{"label":"...","value":0}]}. Include at least two distinct labels. Use only labels and numeric values explicitly present in the question; do not calculate, infer, fill in, or invent any values.',
            },
            {
              role: 'user',
              content: question,
            },
          ],
        }),
      }
    )

    const result = await response.json()

    if (!response.ok) {
      console.error('Visualization AI error:', result)

      return res.status(502).json({
        error: result.error?.message || 'AI request failed'
      })
    }

    const content = result.choices?.[0]?.message?.content
    let visualization

    try {
      visualization = JSON.parse(content)
    } catch (error) {
      console.error('Invalid visualization response:', error)

      return res.status(502).json({
        error: 'AI returned an invalid visualization response'
      })
    }

    if (visualization?.type === 'text') {
      return res.json({
        type: 'text',
        message: 'This question is not suitable for a quantitative chart.'
      })
    }

    const numericValuesInQuestion = question.match(/-?\d[\d,]*(?:\.\d+)?%?/g) || []
    const allowedValues = numericValuesInQuestion.map(value =>
      Number(value.replace(/,/g, '').replace(/%$/, ''))
    )
    const usedValues = []
    const validData = Array.isArray(visualization?.data) &&
      visualization.data.length >= 2 &&
      visualization.data.every(point => {
        if (
          typeof point?.label !== 'string' ||
          !point.label.trim() ||
          !question.toLowerCase().includes(point.label.trim().toLowerCase()) ||
          typeof point.value !== 'number' ||
          !Number.isFinite(point.value)
        ) {
          return false
        }

        const matchingValueIndex = allowedValues.findIndex(
          (value, index) => value === point.value && !usedValues.includes(index)
        )

        if (matchingValueIndex === -1) {
          return false
        }

        usedValues.push(matchingValueIndex)
        return true
      })
    const distinctLabels = validData
      ? new Set(visualization.data.map(point => point.label.trim().toLowerCase()))
      : new Set()

    if (
      visualization?.type !== 'chart' ||
      !['bar', 'line', 'pie'].includes(visualization.chartType) ||
      typeof visualization.title !== 'string' ||
      !visualization.title.trim() ||
      !validData ||
      distinctLabels.size < 2
    ) {
      return res.status(502).json({
        error: 'AI returned an invalid or unsupported chart'
      })
    }

    return res.json({
      type: 'chart',
      chartType: visualization.chartType,
      title: visualization.title,
      data: visualization.data.map(point => ({
        label: point.label.trim(),
        value: point.value
      }))
    })
  } catch (error) {
    console.error('Visualization server error:', error)

    return res.status(500).json({
      error: 'Something went wrong while generating the visualization.'
    })
  }
})

function createAIError(message) {
  const error = new Error(message)
  error.statusCode = 502
  return error
}

async function requestGroq(messages) {
  let response

  try {
    response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'openai/gpt-oss-20b',
          messages,
        }),
      }
    )
  } catch (error) {
    throw createAIError('Unable to connect to the AI service.')
  }

  let data

  try {
    data = await response.json()
  } catch (error) {
    throw createAIError('The AI service returned an invalid response.')
  }

  if (!response.ok) {
    console.error('Groq API error:', data)
    throw createAIError(data.error?.message || 'AI request failed.')
  }

  const answer = data.choices?.[0]?.message?.content
  if (typeof answer !== 'string' || !answer.trim()) {
    throw createAIError('The AI service returned an empty response.')
  }

  return answer.trim()
}

function handleNewEndpointError(res, error, endpointName) {
  console.error(`${endpointName} endpoint error:`, error)
  return res.status(error.statusCode || 500).json({
    error: error.message || 'The request could not be completed.'
  })
}

const studyModes = [
  'Beginner Explanation',
  'Exam Answer',
  'Detailed Explanation',
  'Example-Based Explanation',
]

app.post('/api/study', async (req, res) => {
  try {
    const { question, mode } = req.body || {}

    if (typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ error: 'Question is required.' })
    }

    if (!studyModes.includes(mode)) {
      return res.status(400).json({ error: 'A valid study mode is required.' })
    }

    const answer = await requestGroq([
      {
        role: 'system',
        content: `You are an academic tutor. Explain concepts clearly according to the requested learning mode: ${mode}. Keep the response accurate, helpful, and appropriate for a student.`,
      },
      {
        role: 'user',
        content: question,
      },
    ])

    return res.json({ answer })
  } catch (error) {
    return handleNewEndpointError(res, error, 'Study')
  }
})

app.post('/api/summarize', async (req, res) => {
  try {
    const { text } = req.body || {}

    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Study text is required.' })
    }

    const summary = await requestGroq([
      {
        role: 'system',
        content:
          'You are an academic summarization assistant. Extract the important information from the provided study material. Preserve its meaning, do not add unsupported facts, and return a clear structured summary with headings and concise bullet points.',
      },
      {
        role: 'user',
        content: text,
      },
    ])

    return res.json({ summary })
  } catch (error) {
    return handleNewEndpointError(res, error, 'Summarize')
  }
})

app.post('/api/quiz', async (req, res) => {
  try {
    const { text, count } = req.body || {}

    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Study text is required.' })
    }

    if (![5, 10].includes(count)) {
      return res.status(400).json({
        error: 'Question count must be either 5 or 10.'
      })
    }

    const quiz = await requestGroq([
      {
        role: 'system',
        content: `You are an academic quiz generator. Generate exactly ${count} questions strictly from the supplied study material. Do not invent facts or test information absent from the material. Format the quiz clearly as a numbered list with multiple-choice options and identify the correct answer for each question. If the material does not support ${count} meaningful questions, explain that limitation rather than fabricating content.`,
      },
      {
        role: 'user',
        content: text,
      },
    ])

    return res.json({ quiz })
  } catch (error) {
    return handleNewEndpointError(res, error, 'Quiz')
  }
})

const promptStrategyInstructions = {
  'zero-shot':
    'Answer the user question directly with no role assignment or examples. Use a clear, concise response.',
  'role-based':
    'Answer as a patient and knowledgeable academic tutor. Adapt your explanation to a student and make the reasoning clear.',
  'few-shot':
    'Use the two provided example interactions as a pattern for how to answer the user question. Do not repeat the examples in your answer.',
  structured:
    'Answer using a structured format with a short heading, key points, a relevant example when appropriate, and a concise takeaway. Do not invent facts.',
}

app.post('/api/prompt-lab', async (req, res) => {
  try {
    const { question, strategies } = req.body || {}
    const allowedStrategies = Object.keys(promptStrategyInstructions)

    if (typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ error: 'Question is required.' })
    }

    if (
      !Array.isArray(strategies) ||
      strategies.length === 0 ||
      strategies.some(strategy => !allowedStrategies.includes(strategy)) ||
      new Set(strategies).size !== strategies.length
    ) {
      return res.status(400).json({
        error: 'Select one or more valid, unique prompt strategies.'
      })
    }

    const responses = await Promise.all(
      strategies.map(async strategy => {
        const messages = [
          {
            role: 'system',
            content: `You are responding for the ${strategy} prompt engineering strategy. ${promptStrategyInstructions[strategy]} Never reveal internal chain-of-thought; provide only the final answer.`,
          },
        ]

        if (strategy === 'few-shot') {
          messages.push(
            {
              role: 'user',
              content: 'Example question: What is evaporation?',
            },
            {
              role: 'assistant',
              content:
                'Evaporation is the process in which liquid changes into vapor from its surface.',
            },
            {
              role: 'user',
              content: 'Example question: Why do plants need sunlight?',
            },
            {
              role: 'assistant',
              content:
                'Plants use sunlight as an energy source for photosynthesis, which helps them make sugars.',
            }
          )
        }

        messages.push({
          role: 'user',
          content: question,
        })

        return {
          strategy,
          response: await requestGroq(messages),
        }
      })
    )

    return res.json({ responses })
  } catch (error) {
    return handleNewEndpointError(res, error, 'Prompt lab')
  }
})

app.post('/api/evaluate', async (req, res) => {
  try {
    const { question, referenceAnswer, aiAnswer } = req.body || {}

    if (typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ error: 'Question is required.' })
    }
    if (typeof referenceAnswer !== 'string' || !referenceAnswer.trim()) {
      return res.status(400).json({ error: 'Reference answer is required.' })
    }
    if (typeof aiAnswer !== 'string' || !aiAnswer.trim()) {
      return res.status(400).json({ error: 'AI answer is required.' })
    }

    const content = await requestGroq([
      {
        role: 'system',
        content:
          'You are an AI response evaluator. Evaluate the provided AI answer against the question and reference answer, using only the supplied information. Do not fabricate reference information. Return only a JSON object with numeric scores from 0 to 10 for accuracy, relevance, and completeness; a hallucinationRisk value of "Low", "Medium", or "High"; and a concise feedback string. Do not include markdown code fences. Use this exact shape: {"accuracy":8,"relevance":9,"completeness":8,"hallucinationRisk":"Low","feedback":"..."}',
      },
      {
        role: 'user',
        content: JSON.stringify({ question, referenceAnswer, aiAnswer }),
      },
    ])

    let evaluation

    try {
      const jsonContent = content
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '')
        .trim()

      evaluation = JSON.parse(jsonContent)
    } catch (error) {
      throw createAIError('AI evaluation response could not be parsed.')
    }

    const normalizeScore = value => {
      const score =
        typeof value === 'number'
          ? value
          : typeof value === 'string' && value.trim()
            ? Number(value)
            : NaN

      return Number.isFinite(score) && score >= 0 && score <= 10
        ? score
        : null
    }
    const accuracy = normalizeScore(evaluation?.accuracy)
    const relevance = normalizeScore(evaluation?.relevance)
    const completeness = normalizeScore(evaluation?.completeness)
    const riskValue =
      typeof evaluation?.hallucinationRisk === 'string'
        ? evaluation.hallucinationRisk.trim().toLowerCase()
        : ''
    const hallucinationRisk = {
      low: 'Low',
      medium: 'Medium',
      high: 'High',
    }[riskValue]
    const feedback =
      typeof evaluation?.feedback === 'string'
        ? evaluation.feedback.trim()
        : typeof evaluation?.explanation === 'string'
          ? evaluation.explanation.trim()
          : ''

    const scoreFields = [
      accuracy,
      relevance,
      completeness,
    ]
    const validScores = scoreFields.every(
      score => typeof score === 'number'
    )
    const validHallucinationRisk = Boolean(hallucinationRisk)

    if (
      !validScores ||
      !validHallucinationRisk ||
      !feedback
    ) {
      throw createAIError('AI evaluation response is missing required fields.')
    }

    return res.json({
      accuracy,
      relevance,
      completeness,
      hallucinationRisk,
      feedback
    })
  } catch (error) {
    return handleNewEndpointError(res, error, 'Evaluation')
  }
})

const PORT = process.env.PORT || 5000

if (process.env.VERCEL !== '1') {
  app.listen(PORT, () => {
    console.log(`PromptEdu backend running on http://localhost:${PORT}`)
  })
}

module.exports = app