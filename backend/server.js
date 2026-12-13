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
    const { question } = req.body

    if (!question || !question.trim()) {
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
  'You are PromptEdu, a helpful AI student assistant. Give clear, simple and accurate answers. Always structure your responses for easy reading. Use a short heading when appropriate, followed by bullet points or numbered steps. Keep paragraphs short. Avoid unnecessary tables unless they make the information clearer. Do not use HTML tags.',
             }, {
              role: 'user',
              content: question,
            },
          ],
        }),
      }
    )

    const data = await response.json()

    if (!response.ok) {
      console.error('OpenRouter error:', data)

      return res.status(response.status).json({
        error: data.error?.message || 'AI request failed'
      })
    }

    const answer = data.choices?.[0]?.message?.content

    res.json({
      answer: answer || 'No response received from AI.'
    })
  } catch (error) {
    console.error('Server error:', error)

    res.status(500).json({
      error: 'Something went wrong while contacting the AI.'
    })
  }
})

const PORT = process.env.PORT || 5000

app.listen(PORT, () => {
  console.log(`PromptEdu backend running on http://localhost:${PORT}`)
})