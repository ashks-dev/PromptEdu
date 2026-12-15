import { useEffect, useState } from 'react'

function readHistory(storageKey, isValidEntry) {
  try {
    const storedHistory = window.localStorage.getItem(storageKey)
    if (!storedHistory) return []

    const parsedHistory = JSON.parse(storedHistory)
    if (!Array.isArray(parsedHistory)) return []

    return parsedHistory
      .filter((entry) => entry && isValidEntry(entry))
      .sort((first, second) => second.createdAt - first.createdAt)
  } catch {
    return []
  }
}

export function createHistoryId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export default function usePersistentHistory(storageKey, isValidEntry) {
  const [history, setHistory] = useState(() =>
    readHistory(storageKey, isValidEntry)
  )

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(history))
    } catch {
      // Storage may be unavailable; the current page can still be used.
    }
  }, [history, storageKey])

  return [history, setHistory]
}
