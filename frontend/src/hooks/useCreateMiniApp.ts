import { useState, useEffect, useRef } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Game, GamesListResponse } from '../types/api'
import { useAuth } from '../context/AuthContext'
import { buildMiniAppAiPrompt, parseMiniAppInput } from '../lib/miniapp-helpers'

export function useCreateMiniApp(initialGameId?: string) {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const nameInputRef = useRef<HTMLInputElement | null>(null)
  const codeTextareaRef = useRef<HTMLTextAreaElement | null>(null)

  // Game selection state
  const [selectedGame, setSelectedGame] = useState<Game | null>(null)
  const [selectedGameId, setSelectedGameId] = useState<string>(initialGameId || '')
  const [loadingGame, setLoadingGame] = useState<boolean>(!!initialGameId)

  // Form Fields - empty by default
  const [name, setName] = useState<string>('')
  const [description, setDescription] = useState<string>('')
  const [version, setVersion] = useState<string>('1.0.0')

  // Validation & AI Prompt
  const [fieldErrors, setFieldErrors] = useState<{ game?: string; name?: string; code?: string }>({})
  const [aiGameTitle, setAiGameTitle] = useState<string>('')
  const [aiIdea, setAiIdea] = useState<string>('')
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  // Upload & Paste Code - empty by default
  const [htmlCode, setHtmlCode] = useState<string>('')
  const [pasteInput, setPasteInput] = useState<string>('')
  const [importStatus, setImportStatus] = useState<{ success: boolean; message: string } | null>(null)

  // Submission
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null)

  // Fetch preselected game if provided via URL
  useEffect(() => {
    const queryGameId =
      initialGameId ||
      (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('gameId') : null)

    if (queryGameId) {
      setLoadingGame(true)
      api
        .get<{ game: Game }>(`/games/${queryGameId}`)
        .then((res) => {
          setSelectedGame(res.game)
          setSelectedGameId(res.game.id)
          setAiGameTitle(res.game.title)
        })
        .catch(() => {
          setSelectedGame(null)
          setSelectedGameId('')
        })
        .finally(() => {
          setLoadingGame(false)
        })
    }
  }, [initialGameId])

  // Sync game selection
  const handleSelectGame = (game: Game) => {
    setSelectedGame(game)
    setSelectedGameId(game.id)
    setAiGameTitle(game.title)
    if (fieldErrors.game) {
      setFieldErrors((prev) => ({ ...prev, game: undefined }))
      setSubmitError(null)
    }
  }

  const handleClearGame = () => {
    setSelectedGame(null)
    setSelectedGameId('')
    setAiGameTitle('')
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
      const searchTitle = res.data.gameTitle
      api
        .get<GamesListResponse | Game[]>('/games', { search: searchTitle, limit: 1 })
        .then((resp) => {
          const list = Array.isArray(resp) ? resp : resp.games ?? []
          if (list.length > 0) {
            setSelectedGame(list[0])
            setSelectedGameId(list[0].id)
            setAiGameTitle(list[0].title)
          }
        })
        .catch(() => {})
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
    const prompt = buildMiniAppAiPrompt(aiGameTitle || 'Zvolená desková hra', aiIdea)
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
      setSubmitError('Před odesláním musíte vybrat hru, zadat název a nahrát soubor .html nebo kód.')
      if (errs.name && nameInputRef.current) {
        nameInputRef.current.focus()
        nameInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } else if (errs.code && codeTextareaRef.current) {
        codeTextareaRef.current.focus()
        codeTextareaRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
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
      setSubmitSuccess('Herní plugin byl úspěšně odeslán a čeká na schválení administrátorem.')
    } catch (err: unknown) {
      setSubmitError(err instanceof ApiError ? err.message : 'Nepodařilo se odeslat herní plugin ke schválení.')
    } finally {
      setSubmitting(false)
    }
  }

  const resetForm = () => {
    setSelectedGame(null)
    setSelectedGameId('')
    setName('')
    setDescription('')
    setVersion('1.0.0')
    setHtmlCode('')
    setPasteInput('')
    setImportStatus(null)
    setSubmitSuccess(null)
    setSubmitError(null)
    setFieldErrors({})
  }

  return {
    navigate,
    fileInputRef,
    nameInputRef,
    codeTextareaRef,
    selectedGame,
    selectedGameId,
    loadingGame,
    name,
    setName,
    description,
    setDescription,
    version,
    setVersion,
    fieldErrors,
    setFieldErrors,
    aiGameTitle,
    aiIdea,
    setAiIdea,
    copiedPrompt,
    htmlCode,
    pasteInput,
    setPasteInput,
    importStatus,
    submitting,
    submitError,
    setSubmitError,
    submitSuccess,
    setSubmitSuccess,
    resetForm,
    handleSelectGame,
    handleClearGame,
    handleProcessInput,
    handleFileUpload,
    handleCopyPrompt,
    handleSubmit,
  }
}
