import { useState, useEffect, useRef, useMemo } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Game, GamesListResponse } from '../types/api'
import { useAuth } from '../context/AuthContext'
import { buildMiniAppAiPrompt, copyTextToClipboard, parseMiniAppInput } from '../lib/miniapp-helpers'

/**
 * Manages state, metadata parsing, AI prompt generation, and submission for creating a Mini App plugin.
 */
export function useCreateMiniApp(initialGameId?: string) {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const nameInputRef = useRef<HTMLInputElement | null>(null)
  const codeTextareaRef = useRef<HTMLTextAreaElement | null>(null)

  const [selectedGame, setSelectedGame] = useState<Game | null>(null)
  const [selectedGameId, setSelectedGameId] = useState<string>(initialGameId || '')
  const [loadingGame, setLoadingGame] = useState<boolean>(!!initialGameId)

  const [name, setName] = useState<string>('')
  const [description, setDescription] = useState<string>('')
  const [version, setVersion] = useState<string>('1.0.0')

  const [fieldErrors, setFieldErrors] = useState<{ game?: string; name?: string; code?: string }>({})
  const [aiGameTitle, setAiGameTitle] = useState<string>('')
  const [aiIdea, setAiIdea] = useState<string>('')
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([])
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  const [htmlCode, setHtmlCode] = useState<string>('')
  const [pasteInput, setPasteInput] = useState<string>('')
  const [importStatus, setImportStatus] = useState<{ success: boolean; message: string } | null>(null)

  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null)

  useEffect(() => {
    const queryGameId =
      initialGameId ||
      (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('gameId') : null)

    if (!queryGameId) return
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
      .finally(() => setLoadingGame(false))
  }, [initialGameId])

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

  const toggleFeature = (feature: string) => {
    setSelectedFeatures((prev) =>
      prev.includes(feature) ? prev.filter((item) => item !== feature) : [...prev, feature]
    )
  }

  const generatedPrompt = useMemo(
    () =>
      buildMiniAppAiPrompt({
        gameTitle: selectedGame?.title || aiGameTitle || 'Zvolená desková hra',
        userIdea: aiIdea,
        pluginName: name,
        pluginDescription: description,
        minPlayers: selectedGame?.minPlayers,
        maxPlayers: selectedGame?.maxPlayers,
        category: selectedGame?.category,
        features: selectedFeatures,
      }),
    [selectedGame, aiGameTitle, aiIdea, name, description, selectedFeatures]
  )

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
      api
        .get<GamesListResponse | Game[]>('/games', { search: res.data.gameTitle, limit: 1 })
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

  const handleFileUpload = (file: File) => {
    const reader = new FileReader()
    reader.onload = (e) => handleProcessInput(String(e.target?.result ?? ''))
    reader.readAsText(file)
  }

  const handleCopyPrompt = async () => {
    await copyTextToClipboard(generatedPrompt)
    setCopiedPrompt(true)
    setTimeout(() => setCopiedPrompt(false), 2500)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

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
      await api.post('/plugins', {
        name: name.trim(),
        description: description.trim() || undefined,
        version: version.trim() || '1.0.0',
        gameId: selectedGameId,
        uiSchema: { html: effectiveHtml },
        defaultState: {},
      })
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
    setAiGameTitle('')
    setAiIdea('')
    setSelectedFeatures([])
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
    navigate, fileInputRef, nameInputRef, codeTextareaRef,
    selectedGame, selectedGameId, loadingGame,
    name, setName, description, setDescription, version, setVersion,
    fieldErrors, setFieldErrors,
    aiGameTitle, aiIdea, setAiIdea, selectedFeatures, toggleFeature, generatedPrompt, copiedPrompt,
    htmlCode, pasteInput, setPasteInput, importStatus,
    submitting, submitError, setSubmitError, submitSuccess, setSubmitSuccess,
    resetForm, handleSelectGame, handleClearGame, handleProcessInput, handleFileUpload, handleCopyPrompt, handleSubmit,
  }
}
