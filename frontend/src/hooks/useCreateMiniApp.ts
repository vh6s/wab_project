import { useState, useEffect, useRef } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { api, ApiError } from '../lib/api'
import type { Game } from '../types/api'
import { MINIAPP_TEMPLATES, type MiniAppTemplate } from '../lib/miniapp-templates'
import { useAuth } from '../context/AuthContext'
import { buildMiniAppAiPrompt, parseMiniAppInput } from '../lib/miniapp-helpers'

export function useCreateMiniApp() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const nameInputRef = useRef<HTMLInputElement | null>(null)
  const gameSelectRef = useRef<HTMLSelectElement | null>(null)
  const codeTextareaRef = useRef<HTMLTextAreaElement | null>(null)

  // 2-step state
  const [currentStep, setCurrentStep] = useState<1 | 2>(1)

  // Catalog games
  const [games, setGames] = useState<Game[]>([])
  const [loadingGames, setLoadingGames] = useState(true)

  // Step 1: Form Fields
  const [selectedGameId, setSelectedGameId] = useState<string>('')
  const [name, setName] = useState<string>('')
  const [description, setDescription] = useState<string>('')
  const [version, setVersion] = useState<string>('1.0.0')

  // Validation errors
  const [fieldErrors, setFieldErrors] = useState<{ game?: string; name?: string; code?: string }>({})

  // AI Prompt Generator
  const [aiGameTitle, setAiGameTitle] = useState<string>('Kostky')
  const [aiIdea, setAiIdea] = useState<string>('')
  const [aiFeatures, setAiFeatures] = useState<string[]>([
    'Vícekrokové fáze tahu',
    'Házení kostkami s animací',
    'Počítadlo celkového skóre',
  ])
  const [copiedPrompt, setCopiedPrompt] = useState(false)

  // Step 2: Upload & Paste Code
  const [htmlCode, setHtmlCode] = useState<string>(MINIAPP_TEMPLATES[0].html)
  const [pasteInput, setPasteInput] = useState<string>('')
  const [importStatus, setImportStatus] = useState<{ success: boolean; message: string } | null>(null)

  // Submission
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null)

  // Fetch games
  useEffect(() => {
    async function loadGames() {
      try {
        const res = await api.get<{ games?: Game[] } | Game[]>('/games')
        const items = Array.isArray(res) ? res : res.games ?? []
        setGames(items)
        if (items.length > 0) {
          setSelectedGameId(items[0].id)
          setAiGameTitle(items[0].title)
          setName(`${items[0].title} Mini App`)
        }
      } catch (err: unknown) {
        console.error(err)
      } finally {
        setLoadingGames(false)
      }
    }
    loadGames()
  }, [])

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
      if (!name || name.endsWith('Mini App')) {
        setName(`${g.title} Mini App`)
        if (fieldErrors.name) {
          setFieldErrors((prev) => ({ ...prev, name: undefined }))
        }
      }
    }
  }

  // Load a template
  const handleApplyTemplate = (tmpl: MiniAppTemplate) => {
    setHtmlCode(tmpl.html)
    setName(tmpl.name)
    setDescription(tmpl.description)
    setVersion(tmpl.version)
    setFieldErrors({})
    setSubmitError(null)
    const matchingGame = games.find((g) => g.title.toLowerCase().includes(tmpl.gameTitle.toLowerCase()))
    if (matchingGame) {
      setSelectedGameId(matchingGame.id)
      setAiGameTitle(matchingGame.title)
    }
    setImportStatus({
      success: true,
      message: `Vzorová Mini App „${tmpl.name}“ byla úspěšně načtena.`,
    })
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
      if (match) setSelectedGameId(match.id)
    }

    setImportStatus({
      success: true,
      message: 'HTML kód Mini Appky byl úspěšně zvalidován a připraven k odeslání.',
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

  // Move to Step 2
  const handleProceedToStep2 = () => {
    const errs: { game?: string; name?: string } = {}

    if (!selectedGameId) errs.game = 'Vyberte prosím deskovou hru ze seznamu.'
    if (!name.trim()) errs.name = 'Zadejte prosím název Mini Appky.'

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs)
      setSubmitError('Před pokračováním prosím doplňte chybějící údaje (zvýrazněno červeně).')
      if (errs.name && nameInputRef.current) {
        nameInputRef.current.focus()
        nameInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      } else if (errs.game && gameSelectRef.current) {
        gameSelectRef.current.focus()
        gameSelectRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
      }
      return
    }

    setFieldErrors({})
    setSubmitError(null)
    setCurrentStep(2)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // Submit plugin
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAuthenticated) {
      navigate({ to: '/login' })
      return
    }

    const errs: { game?: string; name?: string; code?: string } = {}
    if (!selectedGameId) errs.game = 'Vyberte deskovou hru v 1. kroku.'
    if (!name.trim()) errs.name = 'Zadejte název Mini Appky v 1. kroku.'
    if (!htmlCode.trim()) errs.code = 'Nahrajte soubor .html nebo vložte HTML kód Mini Appky.'

    if (errs.game || errs.name) {
      setFieldErrors(errs)
      setSubmitError('V 1. kroku chybí povinné údaje.')
      setCurrentStep(1)
      return
    }

    if (errs.code) {
      setFieldErrors(errs)
      setSubmitError('Mini Appka musí obsahovat validní HTML kód.')
      codeTextareaRef.current?.focus()
      codeTextareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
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
          html: htmlCode,
        },
        defaultState: {},
      }

      await api.post('/plugins', payload)
      setSubmitSuccess('Mini Appka byla úspěšně odeslána administrátorovi ke schválení.')
      setTimeout(() => {
        navigate({ to: '/plugins' })
      }, 2000)
    } catch (err: unknown) {
      setSubmitError(err instanceof ApiError ? err.message : 'Nepodařilo se odeslat Mini Appku ke schválení.')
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
    currentStep,
    setCurrentStep,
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
    handleApplyTemplate,
    handleProcessInput,
    handleFileUpload,
    handleCopyPrompt,
    handleProceedToStep2,
    handleSubmit,
  }
}

