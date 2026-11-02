import { createFileRoute, Link } from '@tanstack/react-router'
import { useCreateMiniApp } from '../hooks/useCreateMiniApp'
import { MiniAppAiPromptHelper } from '../components/plugins/MiniAppAiPromptHelper'
import { MiniAppCodeUpload } from '../components/plugins/MiniAppCodeUpload'

export const Route = createFileRoute('/plugins/new')({
  component: CreatePluginPage,
})

function CreatePluginPage() {
  const {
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
  } = useCreateMiniApp()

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

      {submitSuccess && (
        <div role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm font-semibold text-emerald-200">
          ✓ {submitSuccess}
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
                <label htmlFor="plugin-game-select" className="block text-sm font-semibold text-slate-200 mb-1.5">
                  Cílová desková hra <span className="text-rose-400">*</span>
                </label>
                <select
                  id="plugin-game-select"
                  ref={gameSelectRef}
                  value={selectedGameId}
                  onChange={(e) => handleSelectGame(e.target.value)}
                  disabled={loadingGames}
                  className={`w-full rounded-xl border py-2.5 px-3.5 text-sm text-white focus:outline-none disabled:opacity-50 ${
                    fieldErrors.game
                      ? 'border-rose-500 bg-rose-500/10'
                      : 'border-slate-700 bg-slate-950 focus:border-amber-500'
                  }`}
                >
                  <option value="">-- Vyberte deskovou hru ze seznamu --</option>
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
                {fieldErrors.game && (
                  <p role="alert" className="text-sm font-semibold text-rose-400 mt-1.5">
                    {fieldErrors.game}
                  </p>
                )}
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
              aiFeatures={aiFeatures}
              setAiFeatures={setAiFeatures}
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
        </div>
      </div>
    </div>
  )
}
