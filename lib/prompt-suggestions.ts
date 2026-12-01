export type PromptSuggestion = {
  label: string
  prompt: string
}

export const promptSuggestions: PromptSuggestion[] = [
  {
    label: "Explore a new idea",
    prompt:
      "Teach me an interesting idea from science or technology in a clear, memorable way, with one real-world example.",
  },
  {
    label: "Write something fun",
    prompt:
      "Write a playful, original short story about an unexpected discovery. Keep it under 300 words.",
  },
  {
    label: "Plan a focused week",
    prompt:
      "Help me plan a balanced, productive week. Ask what you need to know, then make a practical schedule.",
  },
  {
    label: "Turn notes into action",
    prompt:
      "Help me turn a messy set of notes into clear priorities and next steps. Ask me to share the notes first.",
  },
  {
    label: "Find a quick recipe",
    prompt:
      "Suggest a tasty weeknight meal that takes about 30 minutes. Ask what ingredients or dietary needs I have.",
  },
  {
    label: "Learn in five minutes",
    prompt:
      "Teach me a useful skill or concept in a five-minute lesson, then give me a small exercise to try.",
  },
  {
    label: "Compare two choices",
    prompt:
      "Help me compare two options I’m considering. Ask what matters to me, then give me a concise pros-and-cons table.",
  },
  {
    label: "Get help with code",
    prompt:
      "Help me debug or improve a piece of code. Ask me to share the code and explain what I expected to happen.",
  },
  {
    label: "Explore a repository",
    prompt: "What are the GitHub stats for vercel/ai?",
  },
  {
    label: "Catch up on tech",
    prompt:
      "Search the web for a recent development in AI and explain why it matters in simple terms.",
  },
  {
    label: "Plan a relaxing trip",
    prompt:
      "Help me plan a relaxing weekend trip. Ask about my budget, starting location, and what I enjoy doing.",
  },
  {
    label: "Practice a language",
    prompt:
      "Help me practice a language conversation. Ask which language and level, then chat with me and gently correct mistakes.",
  },
]

export function getFreshPromptSuggestions(count = 4) {
  const shuffled = [...promptSuggestions]

  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex],
      shuffled[index],
    ]
  }

  return shuffled.slice(0, count)
}
