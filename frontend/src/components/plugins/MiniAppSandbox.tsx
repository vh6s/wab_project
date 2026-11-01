import { useEffect, useRef, useState, useCallback, useMemo } from 'react'

export interface MiniAppParticipant {
  id: string
  username: string
  avatarUrl?: string | null
  role?: string
}

export interface MiniAppSandboxProps {
  html: string
  state?: Record<string, unknown>
  onStateChange?: (newState: Record<string, unknown>) => void
  readOnly?: boolean
  currentUserId?: string
  participants?: MiniAppParticipant[]
  isHost?: boolean
  isPaused?: boolean
  activePlayerId?: string
  onNextTurn?: () => void
  onSaveScore?: (score: number, isWinner: boolean) => void
  className?: string
  minHeight?: number | string
}

/**
 * Sanitizes and validates incoming state from the sandboxed iframe
 * to prevent prototype pollution or excessively large payloads.
 */
function sanitizeState(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null
  }
  try {
    const jsonString = JSON.stringify(raw)
    // 64 KB state limit
    if (jsonString.length > 65536) {
      console.warn('MiniApp state payload exceeds maximum limit of 64KB.')
      return null
    }
    const parsed = JSON.parse(jsonString) as Record<string, unknown>
    // Prototype pollution prevention
    delete parsed.__proto__
    delete parsed.constructor
    delete parsed.prototype
    return parsed
  } catch {
    return null
  }
}

/**
 * Deskoverz Client SDK script injected into the sandboxed iframe.
 * Exposes window.Deskoverz to the Mini App code.
 */
function buildSdkScript(initialState: Record<string, unknown>, initialContext: Record<string, unknown>): string {
  const serializedState = JSON.stringify(initialState).replace(/<\/script>/gi, '<\\/script>')
  const serializedContext = JSON.stringify(initialContext).replace(/<\/script>/gi, '<\\/script>')

  return `
<script>
(function() {
  var _listeners = { state: [], turn: [], players: [], pause: [] };
  var _state = ${serializedState};
  var _context = ${serializedContext};

  window.Deskoverz = {
    // Current synchronized table state
    get state() { return _state; },
    get players() { return _context.players || []; },
    get currentUser() { return _context.currentUser || null; },
    get isHost() { return Boolean(_context.isHost); },
    get isPaused() { return Boolean(_context.isPaused); },
    get activePlayerId() { return _context.activePlayerId || null; },
    get readOnly() { return Boolean(_context.readOnly); },

    // Update state (synchronizes across all players at the table in real-time)
    setState: function(updaterOrNewState) {
      if (_context.readOnly) {
        console.warn('Deskoverz: cannot update state in read-only mode.');
        return;
      }
      var nextState = typeof updaterOrNewState === 'function' ? updaterOrNewState(_state) : updaterOrNewState;
      if (nextState && typeof nextState === 'object') {
        _state = Object.assign({}, _state, nextState);
        window.parent.postMessage({ type: 'DESKOVERZ_SET_STATE', state: _state }, '*');
        _notify('state', _state);
      }
    },

    // Advance turn to the next player
    nextTurn: function() {
      if (_context.readOnly) return;
      window.parent.postMessage({ type: 'DESKOVERZ_NEXT_TURN' }, '*');
    },

    // Record score / win for a player
    saveScore: function(score, isWinner) {
      if (_context.readOnly) return;
      window.parent.postMessage({ type: 'DESKOVERZ_SAVE_SCORE', score: Number(score) || 0, isWinner: Boolean(isWinner) }, '*');
    },

    // Event subscriptions
    onStateChange: function(fn) {
      if (typeof fn === 'function') {
        _listeners.state.push(fn);
        fn(_state);
      }
      return function() {
        var idx = _listeners.state.indexOf(fn);
        if (idx !== -1) _listeners.state.splice(idx, 1);
      };
    },
    onTurnChange: function(fn) {
      if (typeof fn === 'function') _listeners.turn.push(fn);
      return function() {
        var idx = _listeners.turn.indexOf(fn);
        if (idx !== -1) _listeners.turn.splice(idx, 1);
      };
    },
    onPlayersChange: function(fn) {
      if (typeof fn === 'function') _listeners.players.push(fn);
      return function() {
        var idx = _listeners.players.indexOf(fn);
        if (idx !== -1) _listeners.players.splice(idx, 1);
      };
    }
  };

  function _notify(type, data) {
    var list = _listeners[type] || [];
    for (var i = 0; i < list.length; i++) {
      try { list[i](data); } catch(e) { console.error(e); }
    }
  }

  // Parent synchronization listener
  window.addEventListener('message', function(event) {
    if (!event.data || typeof event.data !== 'object') return;
    if (event.data.type === 'DESKOVERZ_SYNC') {
      var prevActive = _context.activePlayerId;
      _state = Object.assign({}, event.data.state || {});
      _context = Object.assign({}, event.data.context || {});
      _notify('state', _state);
      _notify('players', _context.players);
      if (prevActive !== _context.activePlayerId) {
        _notify('turn', _context.activePlayerId);
      }
    }
  });

  // Signal ready to parent
  window.addEventListener('DOMContentLoaded', function() {
    window.parent.postMessage({ type: 'DESKOVERZ_READY' }, '*');
  });
})();
</script>
`
}

/**
 * Builds the complete sandboxed HTML document with strict CSP and SDK.
 */
function prepareSandboxedHtml(
  rawHtml: string,
  state: Record<string, unknown>,
  context: Record<string, unknown>
): string {
  const sdkScript = buildSdkScript(state, context)

  // Enforce strict Content-Security-Policy:
  // - connect-src 'none' blocks all outbound network requests (fetch, XHR, WebSocket)
  // - script-src allows inline scripts and safe CDN libraries (Tailwind, React, FontAwesome, etc.)
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https://cdn.tailwindcss.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com https://fonts.googleapis.com https://fonts.gstatic.com https://images.unsplash.com https://api.dicebear.com; connect-src 'none'; media-src data: blob: https:; img-src data: blob: https:;">`

  let html = rawHtml || ''

  // Inject CSP and SDK into <head> or prepend
  if (/<head[^>]*>/i.test(html)) {
    html = html.replace(/<head[^>]*>/i, `$&${cspMeta}${sdkScript}`)
  } else if (/<html[^>]*>/i.test(html)) {
    html = html.replace(/<html[^>]*>/i, `$&<head>${cspMeta}${sdkScript}</head>`)
  } else {
    html = `<!DOCTYPE html><html><head>${cspMeta}${sdkScript}</head><body>${html}</body></html>`
  }

  return html
}

export function MiniAppSandbox({
  html,
  state: externalState,
  onStateChange,
  readOnly = false,
  currentUserId,
  participants = [],
  isHost = false,
  isPaused = false,
  activePlayerId,
  onNextTurn,
  onSaveScore,
  className = '',
  minHeight = 480,
}: MiniAppSandboxProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const [internalState, setInternalState] = useState<Record<string, unknown>>({})
  const currentState = externalState ?? internalState
  const [isIframeReady, setIsIframeReady] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)

  const activeUserId = activePlayerId || participants[0]?.id || currentUserId
  const currentUserObj = participants.find((p) => p.id === currentUserId) || {
    id: currentUserId || 'guest',
    username: 'Hráč',
    role: isHost ? 'HOST' : 'PLAYER',
  }

  const contextData = useMemo(() => ({
    players: participants,
    currentUser: currentUserObj,
    isHost,
    isPaused,
    activePlayerId: activeUserId,
    readOnly,
  }), [participants, currentUserObj, isHost, isPaused, activeUserId, readOnly])

  // Prepare full sandboxed document with injected SDK
  const sandboxedSrcDoc = useMemo(() => {
    return prepareSandboxedHtml(html, currentState, contextData)
  }, [html])

  // Handle incoming postMessage from the sandboxed iframe
  const handleMessage = useCallback(
    (event: MessageEvent) => {
      // Security Check: Only accept messages from our exact iframe window
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) {
        return
      }

      const data = event.data
      if (!data || typeof data !== 'object') return

      switch (data.type) {
        case 'DESKOVERZ_READY':
          setIsIframeReady(true)
          // Send initial state sync to guarantee consistency
          iframeRef.current?.contentWindow?.postMessage(
            { type: 'DESKOVERZ_SYNC', state: currentState, context: contextData },
            '*'
          )
          break

        case 'DESKOVERZ_SET_STATE': {
          if (readOnly) return
          const safeState = sanitizeState(data.state)
          if (safeState) {
            setInternalState(safeState)
            onStateChange?.(safeState)
          }
          break
        }

        case 'DESKOVERZ_NEXT_TURN': {
          if (readOnly) return
          onNextTurn?.()
          break
        }

        case 'DESKOVERZ_SAVE_SCORE': {
          if (readOnly) return
          onSaveScore?.(Number(data.score) || 0, Boolean(data.isWinner))
          break
        }
      }
    },
    [currentState, contextData, onStateChange, onNextTurn, onSaveScore, readOnly]
  )

  useEffect(() => {
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [handleMessage])

  // Sync state changes down to the iframe when props update
  useEffect(() => {
    if (isIframeReady && iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        { type: 'DESKOVERZ_SYNC', state: currentState, context: contextData },
        '*'
      )
    }
  }, [currentState, contextData, isIframeReady])

  return (
    <div
      className={`relative flex flex-col rounded-xl overflow-hidden border border-slate-800 bg-slate-950 transition-all ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none border-none' : className
      }`}
      style={{ minHeight: isFullscreen ? '100vh' : minHeight }}
    >
      {/* Top Mini App Control Bar */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900 border-b border-slate-800 text-[11px] text-slate-400 select-none">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-emerald-400" />
          <span className="font-semibold text-slate-300">Herní plugin Sandbox</span>
          <span className="rounded bg-slate-800 px-1.5 py-0.2 text-[9px] font-mono text-slate-400 border border-slate-700">
            Izolovaný režim
          </span>
        </div>

        <div className="flex items-center gap-2">
          {readOnly && (
            <span className="text-amber-400/90 text-[10px]">Pouze ke čtení</span>
          )}
          <button
            type="button"
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="rounded hover:bg-slate-800 px-2 py-0.5 text-slate-400 hover:text-white transition-colors"
            title={isFullscreen ? 'Zmenšit na normální velikost' : 'Rozbalit na celou obrazovku'}
          >
            {isFullscreen ? '✕ Zmenšit' : '⛶ Celá obrazovka'}
          </button>
        </div>
      </div>

      {/* Sandboxed iFrame
          CRITICAL SECURITY ATTRIBUTES:
          - sandbox="allow-scripts allow-forms":
            Scripts can execute inside the sandbox, but "allow-same-origin" is strictly OMITTED!
            This forces the origin to "null", blocking access to parent window, cookies, and localStorage.
          - "allow-top-navigation" and "allow-popups" are omitted to prevent unwanted redirects.
      */}
      <iframe
        ref={iframeRef}
        srcDoc={sandboxedSrcDoc}
        sandbox="allow-scripts allow-forms"
        title="Deskoverz Herní plugin Sandbox"
        className="w-full flex-1 border-none bg-slate-950"
        style={{ minHeight: isFullscreen ? 'calc(100vh - 32px)' : minHeight }}
      />
    </div>
  )
}

