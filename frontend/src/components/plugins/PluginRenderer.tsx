import { useState, useEffect, useRef } from 'react'
import type {
  PluginUiSchema,
  PluginWidget,
  CounterWidget,
  DiceWidget,
  TimerWidget,
  TrackWidget,
  ScoreTableWidget,
  RuleNoteWidget,
} from '../../types/plugin'

interface PluginRendererProps {
  schema: PluginUiSchema
  state?: Record<string, any>
  onStateChange?: (newState: Record<string, any>) => void
  readOnly?: boolean
  currentUserId?: string
  participants?: Array<{ id: string; username: string; avatarUrl?: string | null }>
}

export function PluginRenderer({
  schema,
  state: externalState,
  onStateChange,
  readOnly = false,
  currentUserId = 'self',
  participants = [],
}: PluginRendererProps) {
  // If no external state is controlled, manage internally for live preview / sandbox
  const [internalState, setInternalState] = useState<Record<string, any>>({})
  const currentState = externalState ?? internalState

  // Selected player for per_player widgets
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(currentUserId)

  const updateState = (updater: (prev: Record<string, any>) => Record<string, any>) => {
    if (readOnly) return
    const newState = updater(currentState)
    if (onStateChange) {
      onStateChange(newState)
    } else {
      setInternalState(newState)
    }
  }

  const getWidgetValue = (widget: PluginWidget, defaultValue: any = 0) => {
    if (widget.scope === 'per_player') {
      const playersState = currentState.players ?? {}
      const targetPlayerState = playersState[selectedPlayerId] ?? {}
      return targetPlayerState[widget.id] ?? defaultValue
    }
    return currentState[widget.id] ?? defaultValue
  }

  const setWidgetValue = (widget: PluginWidget, value: any) => {
    updateState((prev) => {
      if (widget.scope === 'per_player') {
        const players = { ...(prev.players ?? {}) }
        const pState = { ...(players[selectedPlayerId] ?? {}) }
        pState[widget.id] = value
        players[selectedPlayerId] = pState
        return { ...prev, players }
      }
      return { ...prev, [widget.id]: value }
    })
  }

  // Determine grid layout columns
  const getColSpanClass = () => {
    const cols = schema.columns || 2
    if (cols === 1) return 'grid-cols-1'
    if (cols === 3) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
    if (cols === 4) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
    return 'grid-cols-1 sm:grid-cols-2'
  }

  const hasPerPlayerWidgets = schema.widgets.some((w) => w.scope === 'per_player')

  return (
    <div className="space-y-6">
      {/* Schema Header / Title if provided */}
      {schema.title && (
        <div className="border-b border-slate-800 pb-3">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <span>🧩</span>
            <span>{schema.title}</span>
          </h2>
          {schema.description && (
            <p className="text-xs text-slate-400 mt-0.5">{schema.description}</p>
          )}
        </div>
      )}

      {/* Player Selector Bar (if there are player-scoped widgets) */}
      {hasPerPlayerWidgets && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-800/40 border border-slate-700/60 p-2.5">
          <span className="text-xs font-semibold text-slate-400 px-2 uppercase tracking-wider">
            Aktivní hráč:
          </span>
          {participants.length > 0 ? (
            participants.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPlayerId(p.id)}
                className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                  selectedPlayerId === p.id
                    ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
              >
                {p.avatarUrl ? (
                  <img src={p.avatarUrl} alt="" className="h-4 w-4 rounded-full" />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                )}
                <span>{p.username}</span>
                {p.id === currentUserId && (
                  <span className="text-[10px] opacity-75 font-normal">(Vy)</span>
                )}
              </button>
            ))
          ) : (
            // Default demo players for preview / solo mode
            ['Hráč 1 (Vy)', 'Hráč 2', 'Hráč 3'].map((name, idx) => {
              const id = `player_${idx + 1}`
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedPlayerId(id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                    selectedPlayerId === id
                      ? 'bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  {name}
                </button>
              )
            })
          )}
        </div>
      )}

      {/* Widgets Grid */}
      <div className={`grid gap-4 ${getColSpanClass()}`}>
        {schema.widgets.map((widget) => {
          switch (widget.type) {
            case 'counter':
              return (
                <CounterWidgetView
                  key={widget.id}
                  widget={widget}
                  value={getWidgetValue(widget, widget.defaultValue ?? 0)}
                  onChange={(val) => setWidgetValue(widget, val)}
                  readOnly={readOnly}
                />
              )
            case 'dice_roller':
              return (
                <DiceWidgetView
                  key={widget.id}
                  widget={widget}
                  state={currentState[widget.id] ?? { lastRoll: null, history: [] }}
                  onChange={(val) => setWidgetValue(widget, val)}
                  readOnly={readOnly}
                />
              )
            case 'timer':
              return (
                <TimerWidgetView
                  key={widget.id}
                  widget={widget}
                  state={currentState[widget.id] ?? { remainingSeconds: widget.durationSeconds ?? 60, isRunning: false }}
                  onChange={(val) => setWidgetValue(widget, val)}
                  readOnly={readOnly}
                />
              )
            case 'track':
              return (
                <TrackWidgetView
                  key={widget.id}
                  widget={widget}
                  value={getWidgetValue(widget, widget.defaultValue ?? widget.min ?? 0)}
                  onChange={(val) => setWidgetValue(widget, val)}
                  readOnly={readOnly}
                />
              )
            case 'score_table':
              return (
                <ScoreTableWidgetView
                  key={widget.id}
                  widget={widget}
                  state={currentState[widget.id] ?? {}}
                  onChange={(val) => setWidgetValue(widget, val)}
                  participants={participants}
                  readOnly={readOnly}
                />
              )
            case 'rule_note':
              return <RuleNoteWidgetView key={widget.id} widget={widget} />
            default:
              return null
          }
        })}
      </div>
    </div>
  )
}

/* ========================================================================= */
/* Counter Widget View                                                       */
/* ========================================================================= */

function CounterWidgetView({
  widget,
  value,
  onChange,
  readOnly,
}: {
  widget: CounterWidget
  value: number
  onChange: (val: number) => void
  readOnly: boolean
}) {
  const step = widget.step || 1
  const min = widget.min !== undefined ? widget.min : -Infinity
  const max = widget.max !== undefined ? widget.max : Infinity

  const handleAdjust = (delta: number) => {
    if (readOnly) return
    const nextVal = Math.min(max, Math.max(min, value + delta))
    onChange(nextVal)
  }

  const colorStyles: Record<string, { bg: string; text: string; border: string }> = {
    amber: { bg: 'bg-amber-500/10', text: 'text-amber-400', border: 'border-amber-500/30' },
    emerald: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/30' },
    blue: { bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/30' },
    purple: { bg: 'bg-purple-500/10', text: 'text-purple-400', border: 'border-purple-500/30' },
    rose: { bg: 'bg-rose-500/10', text: 'text-rose-400', border: 'border-rose-500/30' },
    slate: { bg: 'bg-slate-800/40', text: 'text-slate-200', border: 'border-slate-700/60' },
    cyan: { bg: 'bg-cyan-500/10', text: 'text-cyan-400', border: 'border-cyan-500/30' },
  }

  const style = colorStyles[widget.color || 'amber'] || colorStyles.amber

  return (
    <div className={`rounded-2xl border p-4 backdrop-blur-sm transition-all ${style.bg} ${style.border}`}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          {widget.icon && <span className="text-xl">{widget.icon}</span>}
          <div>
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">{widget.label}</h4>
            {widget.description && (
              <p className="text-[11px] text-slate-400 leading-tight">{widget.description}</p>
            )}
          </div>
        </div>
        {widget.scope === 'per_player' && (
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-400 border border-slate-700">
            Hráč
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={readOnly || value <= min}
            onClick={() => handleAdjust(-step)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 border border-slate-700 text-lg font-bold text-white shadow-sm hover:bg-slate-700 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            −
          </button>
          {step > 1 && (
            <button
              type="button"
              disabled={readOnly || value <= min}
              onClick={() => handleAdjust(-1)}
              className="flex h-9 px-2 items-center justify-center rounded-xl bg-slate-800/60 border border-slate-700/80 text-xs font-semibold text-slate-300 hover:bg-slate-700 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              -1
            </button>
          )}
        </div>

        <div className="text-center">
          <span className={`text-2xl sm:text-3xl font-black ${style.text}`}>
            {value}
          </span>
          {widget.unit && (
            <span className="text-xs font-medium text-slate-400 ml-1.5">{widget.unit}</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {step > 1 && (
            <button
              type="button"
              disabled={readOnly || value >= max}
              onClick={() => handleAdjust(1)}
              className="flex h-9 px-2 items-center justify-center rounded-xl bg-slate-800/60 border border-slate-700/80 text-xs font-semibold text-slate-300 hover:bg-slate-700 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              +1
            </button>
          )}
          <button
            type="button"
            disabled={readOnly || value >= max}
            onClick={() => handleAdjust(step)}
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 border border-slate-700 text-lg font-bold text-white shadow-sm hover:bg-slate-700 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            +
          </button>
        </div>
      </div>
    </div>
  )
}

/* ========================================================================= */
/* Dice Roller Widget View                                                   */
/* ========================================================================= */

function DiceWidgetView({
  widget,
  state,
  onChange,
  readOnly,
}: {
  widget: DiceWidget
  state: { lastRoll: number | number[] | null; history: number[] }
  onChange: (val: any) => void
  readOnly: boolean
}) {
  const [isRolling, setIsRolling] = useState(false)
  const diceType = widget.diceType || 'd6'

  const rollDice = () => {
    if (readOnly || isRolling) return
    setIsRolling(true)

    setTimeout(() => {
      let result: number | number[] = 1

      if (diceType === '2d6') {
        const d1 = Math.floor(Math.random() * 6) + 1
        const d2 = Math.floor(Math.random() * 6) + 1
        result = [d1, d2]
      } else {
        const sides =
          diceType === 'd20'
            ? 20
            : diceType === 'd10'
            ? 10
            : diceType === 'd4'
            ? 4
            : diceType === 'd8'
            ? 8
            : diceType === 'd12'
            ? 12
            : diceType === 'd100'
            ? 100
            : widget.customSides || 6
        result = Math.floor(Math.random() * sides) + 1
      }

      const totalValue = Array.isArray(result) ? result[0] + result[1] : result
      const newHistory = [totalValue, ...(state.history || [])].slice(0, 5)

      onChange({
        lastRoll: result,
        history: newHistory,
        timestamp: Date.now(),
      })
      setIsRolling(false)
    }, 400)
  }

  const renderResult = () => {
    if (state.lastRoll === null || state.lastRoll === undefined) {
      return <span className="text-slate-500 font-semibold text-sm">Připraveno k hodu</span>
    }
    if (Array.isArray(state.lastRoll)) {
      return (
        <div className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 font-black text-slate-950 text-xl shadow-md">
            {state.lastRoll[0]}
          </span>
          <span className="text-slate-500 font-bold">+</span>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500 font-black text-slate-950 text-xl shadow-md">
            {state.lastRoll[1]}
          </span>
          <span className="text-slate-500 font-bold">=</span>
          <span className="text-2xl font-black text-white ml-1">
            {state.lastRoll[0] + state.lastRoll[1]}
          </span>
        </div>
      )
    }
    return (
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 font-black text-slate-950 text-2xl shadow-lg shadow-amber-500/20">
        {state.lastRoll}
      </div>
    )
  }

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-slate-900/80 p-4 backdrop-blur-sm space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider">{widget.label}</h4>
          <span className="text-[11px] text-amber-400 font-semibold">{diceType.toUpperCase()}</span>
        </div>
        <button
          type="button"
          disabled={readOnly || isRolling}
          onClick={rollDice}
          className={`flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-md shadow-amber-500/20 hover:from-amber-400 hover:to-amber-500 active:scale-95 disabled:opacity-50 transition-all ${
            isRolling ? 'animate-bounce' : ''
          }`}
        >
          <span>🎲</span>
          <span>{isRolling ? 'Hází se...' : 'Hodit kostkou'}</span>
        </button>
      </div>

      <div className="flex items-center justify-between rounded-xl bg-slate-800/50 p-3 border border-slate-800">
        <div className="flex items-center">{renderResult()}</div>

        {state.history && state.history.length > 0 && (
          <div className="text-right">
            <span className="text-[10px] text-slate-400 block uppercase font-medium">Historie</span>
            <div className="flex items-center gap-1 mt-0.5">
              {state.history.map((h, i) => (
                <span
                  key={i}
                  className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-slate-800 text-[10px] font-semibold text-slate-300 border border-slate-700"
                >
                  {h}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/* ========================================================================= */
/* Timer Widget View                                                         */
/* ========================================================================= */

function TimerWidgetView({
  widget,
  state,
  onChange,
  readOnly,
}: {
  widget: TimerWidget
  state: { remainingSeconds: number; isRunning: boolean }
  onChange: (val: any) => void
  readOnly: boolean
}) {
  const defaultSeconds = widget.durationSeconds ?? 60
  const remaining = state.remainingSeconds !== undefined ? state.remainingSeconds : defaultSeconds
  const isRunning = !!state.isRunning
  const timerRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    if (isRunning && remaining > 0) {
      timerRef.current = setTimeout(() => {
        onChange({
          remainingSeconds: remaining - 1,
          isRunning: remaining - 1 > 0,
        })
      }, 1000)
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [isRunning, remaining])

  const toggleRunning = () => {
    if (readOnly) return
    if (remaining <= 0) {
      onChange({ remainingSeconds: defaultSeconds, isRunning: true })
    } else {
      onChange({ ...state, isRunning: !isRunning })
    }
  }

  const resetTimer = () => {
    if (readOnly) return
    onChange({ remainingSeconds: defaultSeconds, isRunning: false })
  }

  const minutes = Math.floor(remaining / 60)
  const seconds = remaining % 60
  const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-slate-900/80 p-4 backdrop-blur-sm space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider">{widget.label}</h4>
          <span className="text-[11px] text-slate-400">Časovač na tah</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={readOnly}
            onClick={resetTimer}
            className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
          >
            Reset
          </button>
          <button
            type="button"
            disabled={readOnly}
            onClick={toggleRunning}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
              isRunning
                ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                : 'bg-emerald-500 text-slate-950 shadow-md shadow-emerald-500/20'
            }`}
          >
            {isRunning ? 'Pozastavit' : 'Spustit'}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-center rounded-xl bg-slate-800/50 p-4 border border-slate-800">
        <span
          className={`font-mono text-3xl font-black tracking-widest ${
            remaining <= 10 && remaining > 0
              ? 'text-rose-400 animate-pulse'
              : remaining === 0
              ? 'text-rose-500'
              : 'text-white'
          }`}
        >
          {formatted}
        </span>
      </div>
    </div>
  )
}

/* ========================================================================= */
/* Track / Progress Widget View                                              */
/* ========================================================================= */

function TrackWidgetView({
  widget,
  value,
  onChange,
  readOnly,
}: {
  widget: TrackWidget
  value: number
  onChange: (val: number) => void
  readOnly: boolean
}) {
  const min = widget.min !== undefined ? widget.min : 0
  const max = widget.max !== undefined ? widget.max : 10
  const step = widget.step || 1

  const handleStep = (delta: number) => {
    if (readOnly) return
    const nextVal = Math.min(max, Math.max(min, value + delta))
    onChange(nextVal)
  }

  const percent = Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100))

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-slate-900/80 p-4 backdrop-blur-sm space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-xs font-bold text-white uppercase tracking-wider">{widget.label}</h4>
          {widget.description && (
            <p className="text-[11px] text-slate-400 leading-tight">{widget.description}</p>
          )}
        </div>
        <div className="text-right">
          <span className="text-lg font-bold text-amber-400">
            {value}
            {widget.unit && <span className="text-xs font-normal text-slate-400 ml-1">{widget.unit}</span>}
          </span>
          <span className="text-[10px] text-slate-500 block">
            {min} až {max}
          </span>
        </div>
      </div>

      {/* Visual Track Bar */}
      <div className="relative h-3 w-full rounded-full bg-slate-800 overflow-hidden border border-slate-700">
        <div
          className="h-full bg-gradient-to-r from-amber-500 to-indigo-500 transition-all duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      {/* Milestones if present */}
      {widget.milestones && (
        <div className="flex justify-between text-[10px] text-slate-400 px-1">
          {widget.milestones.map((m, idx) => (
            <span
              key={idx}
              className={`cursor-pointer hover:text-white transition-colors ${
                value >= m.value ? 'text-amber-400 font-bold' : ''
              }`}
              onClick={() => !readOnly && onChange(m.value)}
            >
              {m.label} ({m.value})
            </span>
          ))}
        </div>
      )}

      {/* Adjust Buttons */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <button
          type="button"
          disabled={readOnly || value <= min}
          onClick={() => handleStep(-step)}
          className="rounded-xl bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-40"
        >
          − {step}
        </button>
        <button
          type="button"
          disabled={readOnly || value >= max}
          onClick={() => handleStep(step)}
          className="rounded-xl bg-slate-800 border border-slate-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-700 disabled:opacity-40"
        >
          + {step}
        </button>
      </div>
    </div>
  )
}

/* ========================================================================= */
/* Score Table Widget View                                                   */
/* ========================================================================= */

function ScoreTableWidgetView({
  widget,
  state,
  onChange,
  participants,
  readOnly,
}: {
  widget: ScoreTableWidget
  state: Record<string, Record<string, number>>
  onChange: (val: any) => void
  participants: Array<{ id: string; username: string }>
  readOnly: boolean
}) {
  const columns = widget.columns || [
    { id: 'vp', label: 'Body ze hry' },
    { id: 'bonus', label: 'Bonusy' },
  ]

  const players =
    participants.length > 0
      ? participants
      : [
          { id: 'p1', username: 'Hráč 1' },
          { id: 'p2', username: 'Hráč 2' },
        ]

  const handleScoreChange = (playerId: string, colId: string, val: number) => {
    if (readOnly) return
    const currentP = { ...(state[playerId] ?? {}) }
    currentP[colId] = isNaN(val) ? 0 : val
    onChange({
      ...state,
      [playerId]: currentP,
    })
  }

  return (
    <div className="rounded-2xl border border-slate-700/80 bg-slate-900/80 p-4 backdrop-blur-sm space-y-3 sm:col-span-2">
      <h4 className="text-xs font-bold text-white uppercase tracking-wider">{widget.label}</h4>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2 pr-4 font-semibold">Hráč</th>
              {columns.map((col) => (
                <th key={col.id} className="py-2 px-2 font-semibold">
                  {col.label}
                </th>
              ))}
              <th className="py-2 pl-4 text-right font-bold text-amber-400">Celkem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {players.map((p) => {
              const pScores = state[p.id] ?? {}
              const total = columns.reduce((acc, col) => acc + (Number(pScores[col.id]) || 0), 0)

              return (
                <tr key={p.id}>
                  <td className="py-2.5 pr-4 font-semibold text-white whitespace-nowrap">
                    {p.username}
                  </td>
                  {columns.map((col) => (
                    <td key={col.id} className="py-2.5 px-2">
                      <input
                        type="number"
                        disabled={readOnly}
                        value={pScores[col.id] ?? ''}
                        onChange={(e) => handleScoreChange(p.id, col.id, parseInt(e.target.value, 10))}
                        placeholder="0"
                        className="h-8 w-16 rounded-lg border border-slate-700 bg-slate-800 px-2 text-center text-xs font-semibold text-white focus:border-amber-500 focus:outline-none"
                      />
                    </td>
                  ))}
                  <td className="py-2.5 pl-4 text-right font-black text-amber-400 text-sm whitespace-nowrap">
                    {total}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* ========================================================================= */
/* Rule Note Widget View                                                     */
/* ========================================================================= */

function RuleNoteWidgetView({ widget }: { widget: RuleNoteWidget }) {
  return (
    <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4 backdrop-blur-sm space-y-1.5 sm:col-span-2">
      <div className="flex items-center gap-2 text-indigo-400 text-xs font-bold uppercase tracking-wider">
        <span>💡</span>
        <span>{widget.label}</span>
      </div>
      <p className="text-xs text-slate-300 leading-relaxed whitespace-pre-line">
        {widget.content}
      </p>
    </div>
  )
}

