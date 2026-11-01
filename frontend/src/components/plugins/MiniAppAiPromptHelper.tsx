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
        <span className="text-xs font-bold text-white uppercase tracking-wider block flex items-center gap-1.5">
          <span>🤖</span>
          <span>2. Generátor zadání pro AI (ChatGPT / Claude)</span>
        </span>
        <p className="text-[11px] text-slate-400">
          Nemáte kód? Zkopírujte připravené zadání do AI a získejte hotovou aplikaci.
        </p>
      </div>

      <div className="space-y-3">
        <div>
          <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
            Požadované funkce pro AI
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {AVAILABLE_FEATURES.map((feat) => {
              const isChecked = aiFeatures.includes(feat)
              return (
                <label
                  key={feat}
                  className={`flex items-center gap-2 p-2 rounded-lg border cursor-pointer text-xs transition-colors ${
                    isChecked
                      ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                      : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) => {
                      if (e.target.checked) setAiFeatures((prev) => [...prev, feat])
                      else setAiFeatures((prev) => prev.filter((f) => f !== feat))
                    }}
                    className="rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-0"
                  />
                  <span>{feat}</span>
                </label>
              )
            })}
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
            Vlastní pravidla nebo mechaniky (volitelné)
          </label>
          <textarea
            rows={2}
            value={aiIdea}
            onChange={(e) => setAiIdea(e.target.value)}
            placeholder="Např: Chci 3 fáze: hod kostkami, výběr bodovaných kombinací a možnost riskovat další hod..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-white placeholder-slate-600 focus:border-amber-500 focus:outline-none resize-none"
          />
        </div>

        <button
          type="button"
          onClick={onCopyPrompt}
          className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 text-xs font-bold text-slate-950 shadow transition-all active:scale-95 flex items-center justify-center gap-2"
        >
          <span>{copiedPrompt ? '✓' : '📋'}</span>
          <span>{copiedPrompt ? 'Zkopírováno do schránky!' : 'Zkopírovat prompt pro AI (ChatGPT / Claude)'}</span>
        </button>
      </div>
    </div>
  )
}
