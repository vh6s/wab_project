import type { RefObject, Dispatch, SetStateAction } from 'react'
import type { Game } from '../../types/api'

export interface MiniAppPromptStepProps {
  games: Game[]
  loadingGames: boolean
  selectedGameId: string
  onSelectGame: (id: string) => void
  aiIdea: string
  setAiIdea: (val: string) => void
  aiFeatures: string[]
  setAiFeatures: Dispatch<SetStateAction<string[]>>
  copiedPrompt: boolean
  onCopyPrompt: () => void
  name: string
  setName: (val: string) => void
  version: string
  setVersion: (val: string) => void
  description: string
  setDescription: (val: string) => void
  fieldErrors: { game?: string; name?: string; code?: string }
  onClearFieldError: (field: 'game' | 'name' | 'code') => void
  nameInputRef: RefObject<HTMLInputElement | null>
  gameSelectRef: RefObject<HTMLSelectElement | null>
}

const AVAILABLE_FEATURES = [
  'Vícekrokové fáze tahu',
  'Házení kostkami s animací',
  'Karetní přebíjení a lízání',
  'Počítadlo celkového skóre',
  'Časovač tahu',
  'Zvukové efekty a konfety',
]

export function MiniAppPromptStep({
  games,
  loadingGames,
  selectedGameId,
  onSelectGame,
  aiIdea,
  setAiIdea,
  aiFeatures,
  setAiFeatures,
  copiedPrompt,
  onCopyPrompt,
  name,
  setName,
  version,
  setVersion,
  description,
  setDescription,
  fieldErrors,
  onClearFieldError,
  nameInputRef,
  gameSelectRef,
}: MiniAppPromptStepProps) {
  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Section 1: AI Prompt Generator */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
        <div className="space-y-1">
          <span className="text-xs font-bold text-white uppercase tracking-wider block">
            1. Vyberte hru a zadejte své nápady
          </span>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Generátor vytvoří přesnou specifikaci pro ChatGPT nebo Claude, která zajistí funkční kód Mini Appky s Deskoverz SDK.
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
              Cílová desková hra *
            </label>
            <select
              ref={gameSelectRef}
              value={selectedGameId}
              onChange={(e) => onSelectGame(e.target.value)}
              disabled={loadingGames}
              className={`w-full rounded-lg border py-2.5 px-3 text-xs text-white focus:outline-none disabled:opacity-50 transition-all ${
                fieldErrors.game
                  ? 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30'
                  : 'border-slate-700 bg-slate-950 focus:border-amber-500'
              }`}
            >
              <option value="">-- Vyberte deskovou hru --</option>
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
            <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
              Požadované funkce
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
              Vaše vlastní herní pravidla nebo mechaniky
            </label>
            <textarea
              rows={3}
              value={aiIdea}
              onChange={(e) => setAiIdea(e.target.value)}
              placeholder="Např: Chci 3 fáze: hod 6 kostkami, výběr bodovaných kombinací a možnost riskovat další hod. Po nule nastane zkáza..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-xs text-white placeholder-slate-600 focus:border-amber-500 focus:outline-none resize-none"
            />
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={onCopyPrompt}
              className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 text-xs font-bold text-slate-950 shadow transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <span>{copiedPrompt ? '✓' : '📋'}</span>
              <span>{copiedPrompt ? 'Zkopírováno do schránky!' : 'Zkopírovat prompt pro AI (ChatGPT / Claude)'}</span>
            </button>
            <p className="text-[10px] text-slate-500 text-center mt-1.5">
              Vložte prompt do ChatGPT nebo Claude a vygenerovaný HTML kód pak nahrajete ve 2. kroku.
            </p>
          </div>
        </div>
      </div>

      {/* Section 2: Form Metadata */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
        <span className="text-xs font-bold text-white uppercase tracking-wider block">
          2. Informace o Mini Appce pro schválení
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-semibold text-slate-400 block mb-1">Přiřazená hra *</label>
            <select
              value={selectedGameId}
              onChange={(e) => onSelectGame(e.target.value)}
              disabled={loadingGames}
              className={`w-full rounded-lg border py-2 px-3 text-xs text-white focus:outline-none disabled:opacity-50 transition-all ${
                fieldErrors.game
                  ? 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30'
                  : 'border-slate-700 bg-slate-950 focus:border-amber-500'
              }`}
            >
              <option value="">-- Vyberte deskovou hru --</option>
              {games.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
            {fieldErrors.game && (
              <p className="text-[11px] font-semibold text-rose-400 mt-1 flex items-center gap-1">
                <span>⚠️</span>
                <span>{fieldErrors.game}</span>
              </p>
            )}
          </div>

          <div>
            <label className="text-[11px] font-semibold text-slate-400 block mb-1">Verze</label>
            <input
              type="text"
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              placeholder="1.0.0"
              className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 px-3 text-xs text-white font-mono focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-slate-400 block mb-1">
            Název Mini Appky <span className="text-rose-400">*</span>
          </label>
          <input
            ref={nameInputRef}
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              if (fieldErrors.name && e.target.value.trim()) {
                onClearFieldError('name')
              }
            }}
            required
            placeholder="Např. KCD Farkle Kostky"
            className={`w-full rounded-lg border py-2.5 px-3 text-xs text-white focus:outline-none transition-all ${
              fieldErrors.name
                ? 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/30 placeholder-rose-300'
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
          <label className="text-[11px] font-semibold text-slate-400 block mb-1">Popis funkcí pro hráče</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Vysvětlete stručně, co Mini Appka dělá..."
            className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs text-white focus:border-amber-500 focus:outline-none resize-none"
          />
        </div>
      </div>
    </div>
  )
}

