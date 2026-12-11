import { createFileRoute, Link } from '@tanstack/react-router'
import { useCreateMiniApp } from '../hooks/useCreateMiniApp'
import { MiniAppAiPromptHelper } from '../components/plugins/MiniAppAiPromptHelper'
import { MiniAppCodeUpload } from '../components/plugins/MiniAppCodeUpload'
import { GameSearchSelect } from '../components/games/GameSearchSelect'

export const Route = createFileRoute('/plugins/new')({
  validateSearch: (search: Record<string, unknown>): { gameId?: string } => ({
    gameId: typeof search.gameId === 'string' ? search.gameId : undefined,
  }),
  component: CreatePluginPage,
})

function CreatePluginPage() {
  const { gameId } = Route.useSearch()
  const {
    fileInputRef,
    nameInputRef,
    codeTextareaRef,
    selectedGame,
    name,
    setName,
    description,
    setDescription,
    fieldErrors,
    setFieldErrors,
    aiIdea,
    setAiIdea,
    selectedFeatures,
    toggleFeature,
    generatedPrompt,
    copiedPrompt,
    htmlCode,
    pasteInput,
    setPasteInput,
    importStatus,
    submitting,
    submitError,
    setSubmitError,
    submitSuccess,
    resetForm,
    handleSelectGame,
    handleClearGame,
    handleProcessInput,
    handleFileUpload,
    handleCopyPrompt,
    handleSubmit,
  } = useCreateMiniApp(gameId)

  const handleCancelClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      (name.trim() || description.trim() || htmlCode.trim() || pasteInput.trim()) &&
      !window.confirm('Opravdu chcete odejít do katalogu? Rozpracovaná data budou ztracena.')
    ) {
      e.preventDefault()
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 space-y-6 pb-28">
      {/* Top Link */}
      <div>
        <Link
          to="/plugins"
          onClick={handleCancelClick}
          className="text-sm font-semibold text-slate-300 hover:text-amber-400 transition-colors"
        >
          ← Zpět do katalogu herních pluginů
        </Link>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white mt-2">
          Přidat nový herní plugin
        </h1>
        <p className="text-sm text-slate-300 mt-1">
          Vyplňte základní údaje, volitelně si zkopírujte zadání pro AI a nahrajte HTML kód herního pluginu.
        </p>
      </div>

      {/* Top Success Alert Banner */}
      {submitSuccess && (
        <div
          role="alert"
          className="rounded-2xl border border-emerald-500/50 bg-emerald-500/10 p-5 text-emerald-200 flex items-center justify-between gap-4 shadow-xl"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400 font-extrabold text-lg">
              ✓
            </span>
            <div>
              <p className="font-bold text-white text-base">Úspěšně odesláno ke schválení!</p>
              <p className="text-sm text-emerald-300">
                Herní plugin byl úspěšně odeslán a čeká na schválení administrátorem.
              </p>
            </div>
          </div>
          <Link
            to="/plugins"
            search={{ submitted: 'true' }}
            className="shrink-0 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition-colors"
          >
            Přejít do katalogu →
          </Link>
        </div>
      )}

      {/* Prominent Success Modal Dialog Alert */}
      {submitSuccess && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="plugin-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-emerald-500/50 bg-slate-900 p-6 sm:p-8 shadow-2xl text-center space-y-5">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>

            <div className="space-y-2">
              <h3 id="plugin-success-title" className="text-xl font-bold text-white">
                Úspěšně odesláno ke schválení!
              </h3>
              <p className="text-sm text-slate-200 leading-relaxed font-medium">
                Herní plugin byl úspěšně odeslán a čeká na schválení administrátorem.
              </p>
              <p className="text-xs text-slate-400">
                Jakmile administrátor plugin schválí, objeví se ve veřejném katalogu a bude připraven k použití u herních stolů.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-3">
              <Link
                to="/plugins"
                search={{ submitted: 'true' }}
                className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-4 py-2.5 text-sm transition-colors text-center"
              >
                Přejít do katalogu pluginů
              </Link>
              <button
                type="button"
                onClick={resetForm}
                className="w-full rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-white font-semibold px-4 py-2.5 text-sm transition-colors"
              >
                Vytvořit další plugin
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unified Form in 1 piece */}
      <form id="create-plugin-form" noValidate onSubmit={handleSubmit}>
        <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 sm:p-8 divide-y divide-slate-800 space-y-8">
          {/* Section 1: Basic Info */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-white">
              1. Základní informace o herním pluginu
            </h2>

            <div className="space-y-4">
              <div>
                <GameSearchSelect
                  selectedGame={selectedGame}
                  onSelectGame={handleSelectGame}
                  onClearGame={handleClearGame}
                  error={fieldErrors.game}
                  label="Cílová desková hra"
                  required
                  placeholder="Hledat hru (např. Catan, Prší, Mars, Kostky...)"
                />
              </div>

              <div>
                <label htmlFor="plugin-name-input" className="block text-sm font-semibold text-slate-200 mb-1.5">
                  Název herního pluginu <span className="text-rose-400">*</span>
                </label>
                <input
                  id="plugin-name-input"
                  ref={nameInputRef}
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    if (fieldErrors.name && e.target.value.trim()) {
                      setFieldErrors((prev) => ({ ...prev, name: undefined }))
                    }
                  }}
                  placeholder="Např. Počítadlo bodů a kostky"
                  className={`w-full rounded-xl border py-2.5 px-3.5 text-sm text-white placeholder-slate-500 focus:outline-none ${
                    fieldErrors.name
                      ? 'border-rose-500 bg-rose-500/10'
                      : 'border-slate-700 bg-slate-950 focus:border-amber-500'
                  }`}
                />
                {fieldErrors.name && (
                  <p role="alert" className="text-sm font-semibold text-rose-400 mt-1.5">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="plugin-desc-input" className="block text-sm font-semibold text-slate-200 mb-1.5">
                  Stručný popis pro hráče (volitelné)
                </label>
                <textarea
                  id="plugin-desc-input"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Co herní plugin umí? (např. automatické počítadlo bodů a házení 6 kostkami...)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: AI Prompt Generator */}
          <div className="pt-8">
            <MiniAppAiPromptHelper
              aiIdea={aiIdea}
              setAiIdea={setAiIdea}
              selectedFeatures={selectedFeatures}
              onToggleFeature={toggleFeature}
              promptPreview={generatedPrompt}
              copiedPrompt={copiedPrompt}
              onCopyPrompt={handleCopyPrompt}
            />
          </div>

          {/* Section 3: HTML Code Upload */}
          <div className="pt-8">
            <MiniAppCodeUpload
              fileInputRef={fileInputRef}
              codeTextareaRef={codeTextareaRef}
              onFileUpload={handleFileUpload}
              pasteInput={pasteInput}
              setPasteInput={setPasteInput}
              onProcessInput={handleProcessInput}
              htmlCode={htmlCode}
              fieldError={fieldErrors.code}
              importStatus={importStatus}
            />
          </div>
        </div>
      </form>

      {/* Bottom Action Bar */}
      <div className="sticky bottom-4 z-30 space-y-2">
        {submitError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500 bg-rose-950 p-3.5 px-4 text-sm font-semibold text-rose-100 flex items-center justify-between gap-3 shadow-xl"
          >
            <span>{submitError}</span>
            <button
              type="button"
              onClick={() => setSubmitError(null)}
              aria-label="Zavřít upozornění"
              className="text-rose-300 hover:text-white px-2 py-0.5 rounded"
            >
              ✕
            </button>
          </div>
        )}

        <div className="rounded-2xl border border-slate-800 bg-slate-900/95 backdrop-blur p-4 flex items-center justify-between gap-4 shadow-xl">
          {submitSuccess ? (
            <>
              <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                <span>✓</span>
                <span>Odesláno ke schválení administrátorem</span>
              </div>
              <Link
                to="/plugins"
                search={{ submitted: 'true' }}
                className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-6 py-2.5 text-sm transition-colors"
              >
                Přejít do katalogu →
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/plugins"
                onClick={handleCancelClick}
                className="text-sm font-semibold text-slate-300 hover:text-white px-3 py-2"
              >
                Zrušit
              </Link>

              <button
                type="submit"
                form="create-plugin-form"
                disabled={submitting}
                className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-6 py-2.5 text-sm transition-colors disabled:opacity-50"
              >
                {submitting ? 'Odesílám...' : 'Odeslat ke schválení →'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
