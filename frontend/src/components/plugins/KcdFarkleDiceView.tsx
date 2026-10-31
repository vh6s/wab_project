import { useState, useMemo } from 'react'
import type { DiceWidget } from '../../types/plugin'

export interface KcdDie {
  id: number
  value: number
  status: 'in_hand' | 'selected' | 'locked'
}

export interface KcdDiceState {
  dice: KcdDie[]
  turnPoints: number
  hasRolled: boolean
  isBust: boolean
  history?: Array<{ score: number; text: string; date: string }>
}

interface KcdFarkleDiceViewProps {
  widget: DiceWidget
  value?: Partial<KcdDiceState>
  onChange: (val: KcdDiceState) => void
  readOnly?: boolean
  onBankPoints?: (points: number) => void
  onNextTurn?: () => void
}

/* ========================================================================= */
/* Farkle / KCD Kostky Scoring Algorithm                                     */
/* ========================================================================= */

export function evaluateFarkleSelection(values: number[]): {
  score: number
  isValid: boolean
  breakdown: string[]
} {
  if (values.length === 0) {
    return { score: 0, isValid: false, breakdown: [] }
  }

  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }
  for (const v of values) {
    if (v >= 1 && v <= 6) counts[v] = (counts[v] || 0) + 1
  }

  let score = 0
  const breakdown: string[] = []

  // 1. Straight 1-6 (all 6 dice)
  if (values.length === 6 && [1, 2, 3, 4, 5, 6].every((n) => counts[n] === 1)) {
    return { score: 1500, isValid: true, breakdown: ['Postupka 1–6 (1 500 b)'] }
  }

  // 2. Three pairs (all 6 dice)
  if (values.length === 6) {
    const pairCount = Object.values(counts).filter((c) => c === 2).length
    if (pairCount === 3) {
      return { score: 1500, isValid: true, breakdown: ['Tři dvojice (1 500 b)'] }
    }
  }

  // 3. Multiples of a kind (3, 4, 5, 6)
  for (let val = 1; val <= 6; val++) {
    const cnt = counts[val]
    if (cnt >= 3) {
      const base = val === 1 ? 1000 : val * 100
      let multiplier = 1
      if (cnt === 4) multiplier = 2
      else if (cnt === 5) multiplier = 4
      else if (cnt === 6) multiplier = 8

      const comboScore = base * multiplier
      score += comboScore

      const names = ['', 'jedniček', 'dvojek', 'trojek', 'čtyřek', 'pětek', 'šestek']
      const countsName = cnt === 3 ? 'Trojice' : cnt === 4 ? 'Čtveřice' : cnt === 5 ? 'Pětice' : 'Šestice'
      breakdown.push(`${countsName} ${names[val]} (+${comboScore.toLocaleString('cs-CZ')} b)`)
      counts[val] = 0 // consumed
    }
  }

  // 4. Single 1s and 5s
  if (counts[1] > 0) {
    const s = counts[1] * 100
    score += s
    breakdown.push(`${counts[1]}× Jednička (+${s} b)`)
    counts[1] = 0
  }

  if (counts[5] > 0) {
    const s = counts[5] * 50
    score += s
    breakdown.push(`${counts[5]}× Pětka (+${s} b)`)
    counts[5] = 0
  }

  // Check if any leftover non-scoring dice were selected
  const remainingUnused = Object.values(counts).reduce((a, b) => a + b, 0)
  const isValid = remainingUnused === 0 && score > 0

  return {
    score,
    isValid,
    breakdown,
  }
}

/** Check whether a set of rolled dice has ANY valid scoring combination */
export function hasAnyScoringOption(values: number[]): boolean {
  if (values.length === 0) return false
  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }
  for (const v of values) counts[v] = (counts[v] || 0) + 1

  if (counts[1] > 0 || counts[5] > 0) return true
  for (let i = 1; i <= 6; i++) {
    if (counts[i] >= 3) return true
  }
  if (values.length === 6 && [1, 2, 3, 4, 5, 6].every((n) => counts[n] === 1)) return true
  if (values.length === 6 && Object.values(counts).filter((c) => c === 2).length === 3) return true

  return false
}

/* ========================================================================= */
/* Die Face Component (Authentic 3x3 Pips)                                    */
/* ========================================================================= */

export function DieFace({
  value,
  isSelected = false,
  isLocked = false,
  isRolling = false,
  onClick,
  disabled = false,
}: {
  value: number
  isSelected?: boolean
  isLocked?: boolean
  isRolling?: boolean
  onClick?: () => void
  disabled?: boolean
}) {
  const pips: Record<number, number[]> = {
    1: [4],
    2: [2, 6],
    3: [2, 4, 6],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8],
  }
  const activePips = pips[value] || [4]

  return (
    <button
      type="button"
      disabled={disabled || isLocked}
      onClick={onClick}
      className={`group relative flex flex-col items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-2 transition-all cursor-pointer shadow-md select-none ${
        isRolling
          ? 'animate-spin bg-amber-50 border-amber-300 text-slate-800'
          : isLocked
          ? 'bg-slate-800/90 border-slate-700 text-slate-400 opacity-80 cursor-not-allowed'
          : isSelected
          ? 'bg-indigo-600 border-indigo-400 text-white -translate-y-1 shadow-lg shadow-indigo-600/30 ring-2 ring-indigo-400/50'
          : 'bg-amber-50 hover:bg-white border-amber-200/80 hover:border-indigo-400 text-slate-900 hover:-translate-y-0.5'
      }`}
      title={
        isLocked
          ? `Odložená kostka (${value})`
          : isSelected
          ? `Vybráno: ${value} (kliknutím vrátíte na stůl)`
          : `Kostka: ${value} (kliknutím odložíte)`
      }
    >
      <div className="grid grid-cols-3 grid-rows-3 w-9 h-9 sm:w-10 sm:h-10 p-1 pointer-events-none">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((idx) => (
          <div key={idx} className="flex items-center justify-center">
            {activePips.includes(idx) && (
              <div
                className={`w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full transition-colors ${
                  isSelected ? 'bg-white' : isLocked ? 'bg-slate-400' : 'bg-slate-900'
                }`}
              />
            )}
          </div>
        ))}
      </div>

      {isLocked && (
        <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-700 text-[9px] font-bold text-slate-200 border border-slate-600">
          ✓
        </span>
      )}
    </button>
  )
}

/* ========================================================================= */
/* Main KCD Farkle Dice Component                                            */
/* ========================================================================= */

const DEFAULT_DICE: KcdDie[] = [
  { id: 1, value: 1, status: 'in_hand' },
  { id: 2, value: 2, status: 'in_hand' },
  { id: 3, value: 3, status: 'in_hand' },
  { id: 4, value: 4, status: 'in_hand' },
  { id: 5, value: 5, status: 'in_hand' },
  { id: 6, value: 6, status: 'in_hand' },
]

export function KcdFarkleDiceView({
  widget,
  value,
  onChange,
  readOnly = false,
  onBankPoints,
  onNextTurn,
}: KcdFarkleDiceViewProps) {
  const diceList = value?.dice && value.dice.length === 6 ? value.dice : DEFAULT_DICE
  const turnPoints = value?.turnPoints ?? 0
  const hasRolled = Boolean(value?.hasRolled)
  const isBust = Boolean(value?.isBust)

  const [rolling, setRolling] = useState(false)
  const [showRules, setShowRules] = useState(false)

  // Dice categorized by status
  const inHandDice = diceList.filter((d) => d.status === 'in_hand')
  const selectedDice = diceList.filter((d) => d.status === 'selected')
  const lockedDice = diceList.filter((d) => d.status === 'locked')

  // Calculate evaluation for currently selected dice in this throw
  const selectedValues = selectedDice.map((d) => d.value)
  const evaluation = useMemo(() => evaluateFarkleSelection(selectedValues), [selectedValues])

  // Total points if player decides to bank right now
  const totalTurnPoints = turnPoints + (evaluation.isValid ? evaluation.score : 0)

  // Are all 6 dice locked or selected? -> HOT DICE (Obrátka)
  const isHotDice =
    evaluation.isValid &&
    inHandDice.length === 0 &&
    selectedDice.length > 0 &&
    selectedDice.length + lockedDice.length === 6

  // ── Actions ──

  // Roll available dice
  const handleRoll = () => {
    if (readOnly || rolling) return

    // If player has selected valid scoring dice in the previous roll, lock them first
    let newDice = [...diceList]
    let newTurnPoints = turnPoints

    if (hasRolled && selectedDice.length > 0 && evaluation.isValid) {
      newTurnPoints += evaluation.score
      newDice = newDice.map((d) => (d.status === 'selected' ? { ...d, status: 'locked' as const } : d))
    }

    // If all 6 dice are locked (Hot dice), reset all 6 back into hand!
    const availableBeforeRoll = newDice.filter((d) => d.status === 'in_hand')
    if (availableBeforeRoll.length === 0) {
      newDice = newDice.map((d) => ({ ...d, status: 'in_hand' as const }))
    }

    setRolling(true)

    setTimeout(() => {
      // Roll random 1-6 for all in_hand dice
      const rolledValues: number[] = []
      const updatedDice = newDice.map((d) => {
        if (d.status === 'in_hand') {
          const val = Math.floor(Math.random() * 6) + 1
          rolledValues.push(val)
          return { ...d, value: val }
        }
        return d
      })

      // Check if this roll is Bust (Spáleno)
      const canScore = hasAnyScoringOption(rolledValues)

      setRolling(false)
      onChange({
        dice: updatedDice,
        turnPoints: canScore ? newTurnPoints : 0,
        hasRolled: true,
        isBust: !canScore,
        history: value?.history || [],
      })
    }, 450)
  }

  // Toggle die selection
  const handleToggleSelectDie = (id: number) => {
    if (readOnly || rolling || !hasRolled || isBust) return

    const updated = diceList.map((d) => {
      if (d.id === id) {
        if (d.status === 'in_hand') return { ...d, status: 'selected' as const }
        if (d.status === 'selected') return { ...d, status: 'in_hand' as const }
      }
      return d
    })

    onChange({
      dice: updated,
      turnPoints,
      hasRolled,
      isBust,
      history: value?.history || [],
    })
  }

  // Bank points and finish turn
  const handleBankPoints = () => {
    if (readOnly || isBust || !evaluation.isValid) return

    const finalScore = totalTurnPoints
    if (onBankPoints) {
      onBankPoints(finalScore)
    }

    const record = {
      score: finalScore,
      text: `Zapsáno ${finalScore} bodů`,
      date: new Date().toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' }),
    }

    // Reset turn
    onChange({
      dice: DEFAULT_DICE.map((d) => ({ ...d, status: 'in_hand' as const })),
      turnPoints: 0,
      hasRolled: false,
      isBust: false,
      history: [record, ...(value?.history || [])].slice(0, 5),
    })

    if (onNextTurn) {
      setTimeout(() => {
        onNextTurn()
      }, 150)
    }
  }

  // Reset turn after bust or voluntary reset
  const handleResetTurn = () => {
    if (readOnly) return
    onChange({
      dice: DEFAULT_DICE.map((d) => ({ ...d, status: 'in_hand' as const })),
      turnPoints: 0,
      hasRolled: false,
      isBust: false,
      history: value?.history || [],
    })
  }

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 p-4 sm:p-5 backdrop-blur-sm space-y-4 sm:col-span-2">
      {/* ── Top Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold text-white uppercase tracking-wider">{widget.label}</h4>
            <span className="rounded-full bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
              KCD Farkle (6 kostek)
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            {widget.description || 'Hoďte 6 kostkami, odkládejte bodované kombinace a sbírejte body.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowRules(!showRules)}
          className="text-xs text-indigo-400 hover:text-indigo-300 font-medium underline transition-colors"
        >
          {showRules ? 'Skrýt bodování' : '📖 Pravidla bodování'}
        </button>
      </div>

      {/* ── Collapsible Rules Cheatsheet ── */}
      {showRules && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300 space-y-2 animate-in fade-in">
          <p className="font-semibold text-white">Bodovací tabulka (Kingdom Come: Deliverance):</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
            <div>• Jednotlivá <strong>1</strong> = 100 b</div>
            <div>• Jednotlivá <strong>5</strong> = 50 b</div>
            <div>• 3× <strong>1</strong> = 1 000 b</div>
            <div>• 3× <strong>2</strong> = 200 b</div>
            <div>• 3× <strong>3</strong> = 300 b</div>
            <div>• 3× <strong>4</strong> = 400 b</div>
            <div>• 3× <strong>5</strong> = 500 b</div>
            <div>• 3× <strong>6</strong> = 600 b</div>
            <div>• Postupka <strong>1–6</strong> = 1 500 b</div>
            <div>• Tři dvojice = 1 500 b</div>
            <div>• Čtveřice / Pětice = 2× / 4× násobek</div>
            <div>• <em>Spáleno</em>: hod bez bodované kostky</div>
          </div>
        </div>
      )}

      {/* ── Turn Score Status Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-950/60 border border-slate-800/80 px-4 py-2.5">
        <div className="flex items-center gap-4 text-xs">
          <div>
            <span className="text-slate-400">Zajištěno v tahu:</span>{' '}
            <strong className="text-white font-mono">{turnPoints.toLocaleString('cs-CZ')} b</strong>
          </div>
          {evaluation.score > 0 && (
            <div>
              <span className="text-slate-400">Vybráno teď:</span>{' '}
              <strong className="text-emerald-400 font-mono">+{evaluation.score.toLocaleString('cs-CZ')} b</strong>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-400">Celkem k zápisu:</span>
          <span className="text-base font-black text-indigo-400 font-mono">
            {totalTurnPoints.toLocaleString('cs-CZ')} b
          </span>
        </div>
      </div>

      {/* ── Bust Alert Banner ── */}
      {isBust && (
        <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-center space-y-2.5 animate-in fade-in">
          <div className="flex items-center justify-center gap-2 text-red-300 font-bold text-sm">
            <span>🔥</span>
            <span>SPÁLENO! (Žádná z hozených kostek neboduje)</span>
          </div>
          <p className="text-xs text-red-200/80">
            Body z tohoto tahu propadají. Můžete zahájit nový tah nebo předat tah dalšímu hráči.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
            <button
              type="button"
              disabled={readOnly}
              onClick={handleResetTurn}
              className="rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-3.5 py-1.5 text-xs font-semibold transition-colors"
            >
              Resetovat kostky
            </button>
            {onNextTurn && (
              <button
                type="button"
                disabled={readOnly}
                onClick={() => {
                  handleResetTurn()
                  setTimeout(() => {
                    onNextTurn()
                  }, 100)
                }}
                className="flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white px-3.5 py-1.5 text-xs font-bold transition-all shadow-md active:scale-95"
              >
                <span>Předat tah dalšímu hráči</span>
                <span>➔</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Hot Dice (Obrátka) Banner ── */}
      {isHotDice && !isBust && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3 text-center space-y-1 animate-in fade-in">
          <div className="flex items-center justify-center gap-2 text-emerald-300 font-bold text-sm">
            <span>✨</span>
            <span>OBRÁTKA! Všechny kostky bodují!</span>
          </div>
          <p className="text-xs text-emerald-200/80">
            Můžete hodit znovu všemi 6 kostkami a pokračovat v násobení bodů, nebo body rovnou bezpečně zapsat.
          </p>
        </div>
      )}

      {/* ── Main Dice Playing Table ── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            {!hasRolled
              ? 'Hoďte kostkami pro zahájení tahu:'
              : isBust
              ? 'Konec tahu (kostky nebodují):'
              : 'Kliknutím na kostky vyberte, které chcete odložit:'}
          </span>
          <span className="font-mono text-[11px] text-slate-500">
            {inHandDice.length} v ruce • {selectedDice.length} vybráno • {lockedDice.length} odloženo
          </span>
        </div>

        {/* Dice Row (Table) */}
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 p-4 rounded-2xl bg-slate-950/50 border border-slate-800/80 min-h-[96px]">
          {diceList.map((die) => (
            <DieFace
              key={die.id}
              value={die.value}
              isSelected={die.status === 'selected'}
              isLocked={die.status === 'locked'}
              isRolling={rolling && die.status === 'in_hand'}
              disabled={readOnly || !hasRolled || isBust}
              onClick={() => handleToggleSelectDie(die.id)}
            />
          ))}
        </div>

        {/* Breakdown of selected combination */}
        {selectedDice.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] text-slate-400">Vybraná kombinace:</span>
            {evaluation.breakdown.map((item, idx) => (
              <span
                key={idx}
                className="rounded-lg bg-indigo-500/15 border border-indigo-500/30 px-2 py-0.5 text-[11px] font-medium text-indigo-300"
              >
                {item}
              </span>
            ))}
            {!evaluation.isValid && (
              <span className="text-[11px] font-semibold text-rose-400">
                ⚠️ Výběr obsahuje nebodující kostky (samostatné 2, 3, 4 nebo 6).
              </span>
            )}
          </div>
        )}
      </div>

      {/* ── Action Buttons ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
        <div className="flex items-center gap-2">
          {!hasRolled ? (
            <button
              type="button"
              disabled={readOnly || rolling}
              onClick={handleRoll}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-95 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all disabled:opacity-40"
            >
              <span>🎲</span>
              <span>{rolling ? 'Házím kostkami...' : 'Hodit 6 kostkami'}</span>
            </button>
          ) : !isBust ? (
            <button
              type="button"
              disabled={readOnly || rolling || (!evaluation.isValid && inHandDice.length < 6)}
              onClick={handleRoll}
              className="flex items-center gap-2 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-200 transition-all disabled:opacity-40"
              title={
                !evaluation.isValid
                  ? 'Před dalším hodem musíte vybrat alespoň jednu bodovanou kombinaci'
                  : 'Riskovat a hodit zbývajícími kostkami'
              }
            >
              <span>🎲</span>
              <span>
                {rolling
                  ? 'Házím...'
                  : isHotDice
                  ? 'Hodit znovu všemi 6 kostkami'
                  : `Hodit zbývajícími (${inHandDice.length}) kostkami`}
              </span>
            </button>
          ) : null}

          {hasRolled && !isBust && (
            <button
              type="button"
              disabled={readOnly || rolling || !evaluation.isValid}
              onClick={handleBankPoints}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-95 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all disabled:opacity-40"
              title="Uložit body do celkového skóre a ukončit tah"
            >
              <span>📥</span>
              <span>Zapsat {totalTurnPoints.toLocaleString('cs-CZ')} b a ukončit tah</span>
            </button>
          )}
        </div>

        {hasRolled && (
          <button
            type="button"
            disabled={readOnly || rolling}
            onClick={handleResetTurn}
            className="rounded-lg px-2.5 py-1.5 text-xs text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            Resetovat tah
          </button>
        )}
      </div>

      {/* ── Recent History ── */}
      {value?.history && value.history.length > 0 && (
        <div className="pt-2 border-t border-slate-800/80 flex items-center gap-2 text-xs text-slate-400 overflow-x-auto">
          <span className="text-[10px] uppercase font-bold text-slate-500 shrink-0">Historie tahů:</span>
          {value.history.map((h, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 rounded-md bg-slate-800/80 px-2 py-0.5 text-[10px] font-mono text-slate-300 border border-slate-700/60 shrink-0"
            >
              <span>+{h.score} b</span>
              <span className="text-slate-500">({h.date})</span>
            </span>
          ))}
        </div>
      )}
    </div>
  )
}

