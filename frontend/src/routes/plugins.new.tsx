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
      (name.trim() || description.trim()) &&
      !window.confirm('Opravdu chcete odejít do katalogu? Rozpracovaná data budou ztracena.')
    ) {
      e.preventDefault()
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 space-y-6 pb-28">
      {/* Top Header / Bar */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <Link
          to="/plugins"
          onClick={handleCancelClick}
          className="flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
        >
          <span className="text-sm">✕</span>
          <span className="font-medium">Katalog pluginů</span>
        </Link>
      </div>

      {/* Page Title */}
      <div className="space-y-1">
        <h1 className="text-2xl font-black text-white tracking-tight">
          Přidat nový herní plugin
        </h1>
        <p className="text-xs text-slate-400">
          Vyplňte základní údaje, volitelně si nechte vygenerovat zadání pro AI a nahrajte HTML kód herního pluginu.
        </p>
      </div>

      {/* Global Alerts */}
      {submitSuccess && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-xs font-semibold text-emerald-300 animate-in fade-in">
          ✓ {submitSuccess}
        </div>
      )}

      {/* Unified Form ("v jednom kuse") */}
      <form id="create-plugin-form" onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 divide-y divide-slate-800/80 space-y-6">
          {/* Sekce 1: Základní informace */}
          <div className="space-y-4">
            <span className="text-xs font-bold text-white uppercase tracking-wider block">
              1. Základní informace o herním pluginu
            </span>

            <div className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                  Cílová desková hra <span className="text-rose-400">*</span>
                </label>
                <select
                  ref={gameSelectRef}
                  value={selectedGameId}
                  onChange={(e) => handleSelectGame(e.target.value)}
                  disabled={loadingGames}
                  className={`w-full rounded-xl border py-2.5 px-3 text-xs text-white focus:outline-none disabled:opacity-50 transition-all ${
                    fieldErrors.game
                      ? 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30'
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
                  <p className="text-[11px] font-semibold text-rose-400 mt-1.5 flex items-center gap-1 animate-in fade-in">
                    <span>⚠️</span>
                    <span>{fieldErrors.game}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                  Název herního pluginu <span className="text-rose-400">*</span>
                </label>
                <input
                  ref={nameInputRef}
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    if (fieldErrors.name && e.target.value.trim()) {
                      setFieldErrors((prev) => ({ ...prev, name: undefined }))
                    }
                  }}
                  required
                  placeholder="Např. KCD Farkle Kostky"
                  className={`w-full rounded-xl border py-2.5 px-3 text-xs text-white focus:outline-none transition-all ${
                    fieldErrors.name
                      ? 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30'
                      : 'border-slate-700 bg-slate-950 focus:border-amber-500'
                  }`}
                />
                {fieldErrors.name && (
                  <p className="text-[11px] font-semibold text-rose-400 mt-1.5 flex items-center gap-1 animate-in fade-in">
                    <span>⚠️</span>
                    <span>{fieldErrors.name}</span>
                  </p>
                )}
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                  Stručný popis pro hráče (volitelné)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Co herní plugin umí? (např. automatické počítadlo bodů a házení 6 kostkami...)"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-white placeholder-slate-600 focus:border-amber-500 focus:outline-none resize-none"
                />
              </div>
            </div>
          </div>

          {/* Sekce 2: Generátor zadání pro AI */}
          <div className="pt-6">
            <MiniAppAiPromptHelper
              aiIdea={aiIdea}
              setAiIdea={setAiIdea}
              aiFeatures={aiFeatures}
              setAiFeatures={setAiFeatures}
              copiedPrompt={copiedPrompt}
              onCopyPrompt={handleCopyPrompt}
            />
          </div>

          {/* Sekce 3: Zdrojový HTML kód */}
          <div className="pt-6">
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

      {/* Sticky Bottom Actions Bar */}
      <div className="sticky bottom-4 z-30 space-y-2">
        {submitError && (
          <div className="bg-rose-950/90 border border-rose-500/50 rounded-xl p-3 px-4 text-xs font-semibold text-rose-200 flex items-center justify-between gap-2 shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-2">
            <div className="flex items-center gap-2">
              <span className="text-base shrink-0">⚠️</span>
              <span>{submitError}</span>
            </div>
            <button
              type="button"
              onClick={() => setSubmitError(null)}
              className="text-rose-400 hover:text-white px-1.5 py-0.5 rounded text-sm transition-colors shrink-0"
              title="Zavřít upozornění"
            >
              ✕
            </button>
          </div>
        )}

        <div className="bg-slate-900/95 backdrop-blur-md border border-slate-800 rounded-2xl p-3 px-5 shadow-2xl flex items-center justify-between gap-4">
          <Link
            to="/plugins"
            onClick={handleCancelClick}
            className="text-xs font-semibold text-slate-400 hover:text-rose-400 transition-colors px-2 py-1.5"
          >
            Zrušit
          </Link>

          <button
            type="submit"
            form="create-plugin-form"
            disabled={submitting}
            className="rounded-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold px-7 py-2.5 text-xs shadow-lg shadow-amber-500/20 flex items-center gap-2 active:scale-95 transition-all disabled:opacity-50"
          >
            <span>{submitting ? 'Odesílám...' : 'Odeslat ke schválení'}</span>
            <span>➔</span>
          </button>
        </div>
      </div>
    </div>
  )
}
