import { useState, useEffect, useRef } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Game } from '../types/api'
import { useAuth } from '../context/AuthContext'
import { buildMiniAppAiPrompt, parseMiniAppInput } from '../lib/miniapp-helpers'

export function useCreateMiniApp(initialGameId?: string) {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const nameInputRef = useRef<HTMLInputElement | null>(null)
  const gameSelectRef = useRef<HTMLSelectElement | null>(null)
  const codeTextareaRef = useRef<HTMLTextAreaElement | null>(null)

  // Catalog games
  const [games, setGames] = useState<Game[]>([])
  const [loadingGames, setLoadingGames] = useState(true)

  // Form Fields - empty by default
  const [selectedGameId, setSelectedGameId] = useState<string>('')
  const [name, setName] = useState<string>('')
  const [description, setDescription] = useState<string>('')
  const [version, setVersion] = useState<string>('1.0.0')

  // Validation & AI Prompt
  const [fieldErrors, setFieldErrors] = useState<{ game?: string; name?: string; code?: string }>({})
  const [aiGameTitle, setAiGameTitle] = useState<string>('Kostky')
  const [aiIdea, setAiIdea] = useState<string>('')
  const [aiFeatures, setAiFeatures] = useState<string[]>([
    'Vícekrokové fáze tahu',
    'Házení kostkami s animací',
    'Počítadlo celkového skóre',
  ])
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  // Upload & Paste Code - empty by default
  const [htmlCode, setHtmlCode] = useState<string>('')
  const [pasteInput, setPasteInput] = useState<string>('')
  const [importStatus, setImportStatus] = useState<{ success: boolean; message: string } | null>(null)

  // Submission
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null)

  // Fetch games & preselect if provided via URL
  useEffect(() => {
    async function loadGames() {
      try {
        const res = await api.get<{ games?: Game[] } | Game[]>('/games')
        const items = Array.isArray(res) ? res : res.games ?? []
        setGames(items)

        const queryGameId =
          initialGameId ||
          (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('gameId') : null)

        const matched = queryGameId ? items.find((g) => g.id === queryGameId) : null

        if (matched) {
          setSelectedGameId(matched.id)
          setAiGameTitle(matched.title)
        } else if (items.length > 0) {
          setSelectedGameId(items[0].id)
          setAiGameTitle(items[0].title)
        }
      } catch (err: unknown) {
        console.error(err)
      } finally {
        setLoadingGames(false)
      }
    }
    loadGames()
  }, [initialGameId])

  // Sync game selection
  const handleSelectGame = (gameId: string) => {
    setSelectedGameId(gameId)
    if (fieldErrors.game && gameId) {
      setFieldErrors((prev) => ({ ...prev, game: undefined }))
      setSubmitError(null)
    }
    const g = games.find((item) => item.id === gameId)
    if (g) {
      setAiGameTitle(g.title)
    }
  }

  // Handle parse
  const handleProcessInput = (raw: string) => {
    const res = parseMiniAppInput(raw)
    if (!res.success || !res.data) {
      setImportStatus({ success: false, message: res.error || 'Chyba při zpracování kódu.' })
      return
    }

    setHtmlCode(res.data.html)
    if (fieldErrors.code) {
      setFieldErrors((prev) => ({ ...prev, code: undefined }))
      setSubmitError(null)
    }
    if (res.data.name && !name) setName(res.data.name)
    if (res.data.description && !description) setDescription(res.data.description)
    if (res.data.version) setVersion(res.data.version)

    if (res.data.gameTitle && !selectedGameId) {
      const match = games.find((g) => g.title.toLowerCase().includes(res.data!.gameTitle!.toLowerCase()))
      if (match) {
        setSelectedGameId(match.id)
        setAiGameTitle(match.title)
      }
    }

    setImportStatus({
      success: true,
      message: 'HTML kód herního pluginu byl úspěšně načten a zvalidován.',
    })
  }

  // File upload
  const handleFileUpload = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      handleProcessInput(text)
    }
    reader.readAsText(file)
  }

  // Copy prompt
  const handleCopyPrompt = async () => {
    const prompt = buildMiniAppAiPrompt(aiGameTitle, aiIdea, aiFeatures)
    try {
      await navigator.clipboard.writeText(prompt)
      setCopiedPrompt(true)
      setTimeout(() => setCopiedPrompt(false), 2500)
    } catch {
      // ignore
    }
  }

  // Submit plugin with strict validation
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Auto-parse pasted code if user didn't click "Načíst HTML kód" button
    let effectiveHtml = htmlCode.trim()
    if (!effectiveHtml && pasteInput.trim()) {
      const parsed = parseMiniAppInput(pasteInput.trim())
      if (parsed.success && parsed.data) {
        effectiveHtml = parsed.data.html
        setHtmlCode(parsed.data.html)
        if (!name && parsed.data.name) setName(parsed.data.name)
      }
    }

    const errs: { game?: string; name?: string; code?: string } = {}
    if (!selectedGameId) errs.game = 'Vyberte cílovou deskovou hru ze seznamu.'
    if (!name.trim()) errs.name = 'Zadejte název herního pluginu.'
    if (!effectiveHtml) errs.code = 'Nahrajte soubor .html nebo vložte HTML kód herního pluginu.'

    // If anything is missing, NEVER submit or redirect!
    if (errs.game || errs.name || errs.code) {
      setFieldErrors(errs)
      setSubmitError('Před odesláním musíte zadat název a nahrát soubor .html nebo kód.')
      if (errs.name && nameInputRef.current) {
        nameInputRef.current.focus()
        nameInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } else if (errs.code && codeTextareaRef.current) {
        codeTextareaRef.current.focus()
        codeTextareaRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } else if (errs.game && gameSelectRef.current) {
        gameSelectRef.current.focus()
        gameSelectRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      return
    }

    if (!isAuthenticated) {
      setSubmitError('Pro odeslání herního pluginu ke schválení se musíte nejprve přihlásit.')
      return
    }

    try {
      setSubmitting(true)
      setSubmitError(null)
      setFieldErrors({})

      const payload = {
        name: name.trim(),
        description: description.trim() || undefined,
        version: version.trim() || '1.0.0',
        gameId: selectedGameId,
        uiSchema: {
          html: effectiveHtml,
        },
        defaultState: {},
      }

      await api.post('/plugins', payload)
      setSubmitSuccess('Herní plugin byl úspěšně odeslán administrátorovi ke schválení.')
      setTimeout(() => {
        navigate({ to: '/plugins' })
      }, 2000)
    } catch (err: unknown) {
      setSubmitError(err instanceof ApiError ? err.message : 'Nepodařilo se odeslat herní plugin ke schválení.')
    } finally {
      setSubmitting(false)
    }
  }

  return {
    navigate,
    fileInputRef,
    nameInputRef,
    gameSelectRef,
    codeTextareaRef,
    games,
    loadingGames,
    selectedGameId,
    name,
    setName,
    description,
    setDescription,
    version,
    setVersion,
    fieldErrors,
    setFieldErrors,
    aiIdea,
    setAiIdea,
    aiFeatures,
    setAiFeatures,
    copiedPrompt,
    htmlCode,
    pasteInput,
    setPasteInput,
    importStatus,
    submitting,
    submitError,
    setSubmitError,
    submitSuccess,
    handleSelectGame,
    handleProcessInput,
    handleFileUpload,
    handleCopyPrompt,
    handleSubmit,
  }
}
