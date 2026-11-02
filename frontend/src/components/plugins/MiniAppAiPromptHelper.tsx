export interface MiniAppAiPromptHelperProps {
  aiIdea: string
  setAiIdea: (val: string) => void
  copiedPrompt: boolean
  onCopyPrompt: () => void
}

export function MiniAppAiPromptHelper({
  aiIdea,
  setAiIdea,
  copiedPrompt,
  onCopyPrompt,
}: MiniAppAiPromptHelperProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-white">
          2. Generátor zadání pro AI (volitelné)
        </h2>
        <p className="text-sm text-slate-300">
          Nemáte hotový kód? Zkopírujte připravené zadání do AI (např. ChatGPT nebo Claude) a nechte si herní plugin vygenerovat.
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <label htmlFor="plugin-ai-idea" className="block text-sm font-semibold text-slate-200 mb-1.5">
            Vlastní pravidla nebo přání (volitelné)
          </label>
          <textarea
            id="plugin-ai-idea"
            rows={2}
            value={aiIdea}
            onChange={(e) => setAiIdea(e.target.value)}
            placeholder="Např. Chci 3 fáze: hod kostkami, výběr bodovaných kombinací a možnost riskovat další hod..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white placeholder-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={onCopyPrompt}
          className="w-full rounded-xl border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 py-3 text-sm font-bold text-amber-300 transition-colors flex items-center justify-center gap-2"
        >
          <span>{copiedPrompt ? '✓ Zadání zkopírováno do schránky!' : 'Zkopírovat zadání pro AI'}</span>
        </button>
      </div>
    </div>
  )
}
