import type { Dispatch, SetStateAction } from 'react'

export interface MiniAppAiPromptHelperProps {
  aiIdea: string
  setAiIdea: (val: string) => void
  aiFeatures: string[]
  setAiFeatures: Dispatch<SetStateAction<string[]>>
  copiedPrompt: boolean
  onCopyPrompt: () => void
}

const AVAILABLE_FEATURES = [
  'Vícekrokové fáze tahu',
  'Házení kostkami s animací',
  'Karetní přebíjení a lízání',
  'Počítadlo celkového skóre',
  'Časovač tahu',
  'Zvukové efekty a konfety',
]

export function MiniAppAiPromptHelper({
  aiIdea,
  setAiIdea,
  aiFeatures,
  setAiFeatures,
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
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold text-slate-200">
            Vyberte požadované prvky
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {AVAILABLE_FEATURES.map((feat) => {
              const isChecked = aiFeatures.includes(feat)
              return (
                <label
                  key={feat}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer text-sm transition-colors ${
                    isChecked
                      ? 'bg-amber-500/15 border-amber-500 text-amber-200 font-medium'
                      : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) => {
                      if (e.target.checked) setAiFeatures((prev) => [...prev, feat])
                      else setAiFeatures((prev) => prev.filter((f) => f !== feat))
                    }}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900 text-amber-500"
                  />
                  <span>{feat}</span>
                </label>
              )
            })}
          </div>
        </fieldset>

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
