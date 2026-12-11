const PRESET_FEATURES = [
  'Házení kostkami nebo losování',
  'Karty a skrytá ruka hráče',
  'Fáze tahu a akční body',
  'Zvukové efekty',
  'Stručná nápověda pravidel',
] as const

export interface MiniAppAiPromptHelperProps {
  aiIdea: string
  setAiIdea: (val: string) => void
  selectedFeatures: string[]
  onToggleFeature: (feature: string) => void
  promptPreview: string
  copiedPrompt: boolean
  onCopyPrompt: () => void
}

export function MiniAppAiPromptHelper({
  aiIdea,
  setAiIdea,
  selectedFeatures,
  onToggleFeature,
  promptPreview,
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
          Nemáte hotový kód? Vyberte požadované prvky, zkopírujte připravené zadání a nechte si herní plugin vygenerovat.
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <span className="mb-2 block text-sm font-semibold text-slate-200">
            Herní prvky v pluginu (volitelné)
          </span>
          <div className="flex flex-wrap gap-2">
            {PRESET_FEATURES.map((feature) => {
              const isSelected = selectedFeatures.includes(feature)
              return (
                <button
                  key={feature}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onToggleFeature(feature)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    isSelected
                      ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  {isSelected ? `✓ ${feature}` : feature}
                </button>
              )
            })}
          </div>
        </div>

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

        <details className="rounded-xl border border-slate-800 bg-slate-950/70">
          <summary className="cursor-pointer select-none px-3.5 py-2.5 text-xs font-semibold text-slate-300 hover:text-white">
            Zobrazit náhled připraveného zadání
          </summary>
          <pre className="max-h-64 overflow-auto whitespace-pre-wrap border-t border-slate-800 p-3.5 font-mono text-[11px] leading-relaxed text-slate-300">
            {promptPreview}
          </pre>
        </details>
      </div>
    </div>
  )
}
