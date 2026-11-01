import { createFileRoute, Link } from '@tanstack/react-router'
import { MINIAPP_TEMPLATES } from '../lib/miniapp-templates'
import { useCreateMiniApp } from '../hooks/useCreateMiniApp'
import { MiniAppPromptStep } from '../components/plugins/MiniAppPromptStep'
import { MiniAppUploadStep } from '../components/plugins/MiniAppUploadStep'
import { MiniAppBottomBar } from '../components/plugins/MiniAppBottomBar'

export const Route = createFileRoute('/plugins/new')({
  component: CreatePluginPage,
})

function CreatePluginPage() {
  const {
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
  } = useCreateMiniApp()

  const selectedGame = games.find((g) => g.id === selectedGameId)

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

        {/* Templates quick selector */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] text-slate-500 hidden sm:inline">Vzory:</span>
          {MINIAPP_TEMPLATES.map((tmpl) => (
            <button
              key={tmpl.id}
              type="button"
              onClick={() => handleApplyTemplate(tmpl)}
              className="rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 hover:text-white px-2 py-0.5 text-[11px] text-slate-300 transition-colors"
            >
              {tmpl.gameTitle}
            </button>
          ))}
        </div>
      </div>

      {/* Modern Segmented Stepper */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold text-amber-400">Krok {currentStep} ze 2</span>
          <span className="text-slate-400 font-medium">
            {currentStep === 1 ? '1. Nápad & Parametry' : '2. Nahrání kódu & Odeslání'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div
            className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
              currentStep >= 1 ? 'bg-amber-500 shadow-sm shadow-amber-500/40' : 'bg-slate-800'
            }`}
          />
          <div
            className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
              currentStep === 2 ? 'bg-amber-500 shadow-sm shadow-amber-500/40' : 'bg-slate-800'
            }`}
          />
        </div>

        <div className="pt-2">
          <h1 className="text-2xl font-black text-white tracking-tight">
            {currentStep === 1 ? 'Nápad & Informace' : 'Nahrání kódu'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {currentStep === 1
              ? 'Vyberte hru, vytvořte specifikaci pro AI a zadejte základní informace o Mini Appce.'
              : 'Nahrajte soubor .html nebo vložte kód a odešlete Mini Appku ke schválení administrátorem.'}
          </p>
        </div>
      </div>

      {/* Global Alerts */}
      {submitSuccess && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 text-xs font-semibold text-emerald-300 animate-in fade-in">
          ✓ {submitSuccess}
        </div>
      )}

      {/* Step Views */}
      {currentStep === 1 ? (
        <MiniAppPromptStep
          games={games}
          loadingGames={loadingGames}
          selectedGameId={selectedGameId}
          onSelectGame={handleSelectGame}
          aiIdea={aiIdea}
          setAiIdea={setAiIdea}
          aiFeatures={aiFeatures}
          setAiFeatures={setAiFeatures}
          copiedPrompt={copiedPrompt}
          onCopyPrompt={handleCopyPrompt}
          name={name}
          setName={setName}
          version={version}
          setVersion={setVersion}
          description={description}
          setDescription={setDescription}
          fieldErrors={fieldErrors}
          onClearFieldError={(f) => setFieldErrors((prev) => ({ ...prev, [f]: undefined }))}
          nameInputRef={nameInputRef}
          gameSelectRef={gameSelectRef}
        />
      ) : (
        <MiniAppUploadStep
          name={name}
          version={version}
          description={description}
          selectedGameTitle={selectedGame?.title || 'Hra'}
          onEditMetadata={() => setCurrentStep(1)}
          fileInputRef={fileInputRef}
          codeTextareaRef={codeTextareaRef}
          onFileUpload={handleFileUpload}
          pasteInput={pasteInput}
          setPasteInput={setPasteInput}
          onProcessInput={handleProcessInput}
          htmlCode={htmlCode}
          fieldErrors={fieldErrors}
          importStatus={importStatus}
          onSubmit={handleSubmit}
        />
      )}

      {/* Sticky Bottom Actions Bar */}
      <MiniAppBottomBar
        currentStep={currentStep}
        submitError={submitError}
        onDismissError={() => setSubmitError(null)}
        onCancelClick={handleCancelClick}
        onProceedToStep2={handleProceedToStep2}
        onBackToStep1={() => {
          setSubmitError(null)
          setFieldErrors({})
          setCurrentStep(1)
        }}
        submitting={submitting}
        isSubmitDisabled={!htmlCode.trim()}
      />
    </div>
  )
}
