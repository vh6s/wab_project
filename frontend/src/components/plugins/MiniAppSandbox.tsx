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

function sanitizeState(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  try {
    const jsonString = JSON.stringify(raw)
    if (jsonString.length > 65536) return null
    const parsed = JSON.parse(jsonString) as Record<string, unknown>
    Reflect.deleteProperty(parsed, '__proto__')
    Reflect.deleteProperty(parsed, 'constructor')
    Reflect.deleteProperty(parsed, 'prototype')
    return parsed
  } catch {
    return null
  }
}

/**
 * Deskoverz Client SDK + Seamless Auto-Height Observer injected into the sandboxed iframe.
 */
function buildSdkScript(initialState: Record<string, unknown>, initialContext: Record<string, unknown>): string {
  const serializedState = JSON.stringify(initialState).replace(/<\/script>/gi, '<\\/script>')
  const serializedContext = JSON.stringify(initialContext).replace(/<\/script>/gi, '<\\/script>')

  return `
<style>
  html, body {
    background: transparent !important;
    margin: 0 !important;
    padding: 0 !important;
    overflow: hidden !important;
  }
  body > div {
    max-width: 100% !important;
    margin: 0 !important;
  }
</style>
<script>
(function() {
  var _listeners = { state: [], turn: [], players: [], pause: [] };
  var _state = ${serializedState};
  var _context = ${serializedContext};

  window.Deskoverz = {
    get state() { return _state; },
    get players() { return _context.players || []; },
    get currentUser() { return _context.currentUser || null; },
    get isHost() { return Boolean(_context.isHost); },
    get isPaused() { return Boolean(_context.isPaused); },
    get activePlayerId() { return _context.activePlayerId || null; },
    get readOnly() { return Boolean(_context.readOnly); },

    setState: function(updaterOrNewState) {
      if (_context.readOnly) return;
      var nextState = typeof updaterOrNewState === 'function' ? updaterOrNewState(_state) : updaterOrNewState;
      if (nextState && typeof nextState === 'object') {
        _state = Object.assign({}, _state, nextState);
        window.parent.postMessage({ type: 'DESKOVERZ_SET_STATE', state: _state }, '*');
        _notify('state', _state);
        _reportHeight();
      }
    },

    nextTurn: function() {
      if (_context.readOnly) return;
      window.parent.postMessage({ type: 'DESKOVERZ_NEXT_TURN' }, '*');
    },

    saveScore: function(score, isWinner) {
      if (_context.readOnly) return;
      window.parent.postMessage({ type: 'DESKOVERZ_SAVE_SCORE', score: Number(score) || 0, isWinner: Boolean(isWinner) }, '*');
    },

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

  var _lastHeight = 0;
  function _reportHeight() {
    if (!document.body) return;
    var h = Math.max(document.body.scrollHeight, document.body.offsetHeight, document.documentElement.offsetHeight);
    if (h > 0 && Math.abs(h - _lastHeight) > 2) {
      _lastHeight = h;
      window.parent.postMessage({ type: 'DESKOVERZ_RESIZE', height: h }, '*');
    }
  }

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
      setTimeout(_reportHeight, 20);
    }
  });

  window.addEventListener('DOMContentLoaded', function() {
    window.parent.postMessage({ type: 'DESKOVERZ_READY' }, '*');
    _reportHeight();
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver(_reportHeight).observe(document.body);
    }
    if (typeof MutationObserver !== 'undefined') {
      new MutationObserver(_reportHeight).observe(document.body, { childList: true, subtree: true, attributes: true });
    }
    window.addEventListener('load', _reportHeight);
    setTimeout(_reportHeight, 150);
    setTimeout(_reportHeight, 500);
  });
})();
</script>
`
}

function prepareSandboxedHtml(rawHtml: string, state: Record<string, unknown>, context: Record<string, unknown>): string {
  const sdkScript = buildSdkScript(state, context)
  const cspMeta = `<meta http-equiv="Content-Security-Policy" content="default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob: https://cdn.tailwindcss.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com https://fonts.googleapis.com https://fonts.gstatic.com https://images.unsplash.com https://api.dicebear.com; connect-src 'none'; media-src data: blob: https:; img-src data: blob: https:;">`
  let html = rawHtml || ''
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
  const [contentHeight, setContentHeight] = useState<number>(typeof minHeight === 'number' ? minHeight : 480)

  const activeUserId = activePlayerId || participants[0]?.id || currentUserId
  const currentUserObj = participants.find((p) => p.id === currentUserId) || {
    id: currentUserId || 'guest',
    username: 'Hráč',
    role: isHost ? 'HOST' : 'PLAYER',
  }

  const contextData = useMemo(
    () => ({ players: participants, currentUser: currentUserObj, isHost, isPaused, activePlayerId: activeUserId, readOnly }),
    [participants, currentUserObj, isHost, isPaused, activeUserId, readOnly]
  )

  const sandboxedSrcDoc = useMemo(() => prepareSandboxedHtml(html, currentState, contextData), [html])

  const handleMessage = useCallback(
    (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return
      const data = event.data
      if (!data || typeof data !== 'object') return

      switch (data.type) {
        case 'DESKOVERZ_READY':
          setIsIframeReady(true)
          iframeRef.current?.contentWindow?.postMessage({ type: 'DESKOVERZ_SYNC', state: currentState, context: contextData }, '*')
          break
        case 'DESKOVERZ_RESIZE': {
          const nextH = Number(data.height)
          if (nextH > 40 && nextH < 5000) setContentHeight(nextH)
          break
        }
        case 'DESKOVERZ_SET_STATE': {
          if (readOnly) return
          const safeState = sanitizeState(data.state)
          if (safeState) {
            setInternalState(safeState)
            onStateChange?.(safeState)
          }
          break
        }
        case 'DESKOVERZ_NEXT_TURN':
          if (!readOnly) onNextTurn?.()
          break
        case 'DESKOVERZ_SAVE_SCORE':
          if (!readOnly) onSaveScore?.(Number(data.score) || 0, Boolean(data.isWinner))
          break
      }
    },
    [currentState, contextData, onStateChange, onNextTurn, onSaveScore, readOnly]
  )

  useEffect(() => {
    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [handleMessage])

  useEffect(() => {
    if (isIframeReady && iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage({ type: 'DESKOVERZ_SYNC', state: currentState, context: contextData }, '*')
    }
  }, [currentState, contextData, isIframeReady])

  return (
    <div className={`w-full ${className}`}>
      <iframe
        ref={iframeRef}
        srcDoc={sandboxedSrcDoc}
        sandbox="allow-scripts allow-forms"
        scrolling="no"
        title="Herní plugin"
        className="w-full border-none bg-transparent block overflow-hidden transition-[height] duration-150"
        style={{ height: `${contentHeight}px` }}
      />
    </div>
  )
}
