import { useEffect, useRef, useCallback, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { api } from '../lib/api'
import type { SessionMessage, SessionTurnState } from '../types/api'

interface UseSessionRealtimeOptions {
  sessionId: string
  isAuthenticated: boolean
  isParticipant: boolean
  onNewMessage?: (msg: SessionMessage) => void
  onGameStateChange?: (newGameState: Record<string, unknown>) => void
  onTurnChange?: (newTurn: SessionTurnState) => void
  onSessionUpdated?: () => void
  onPlayerKicked?: (payload: { userId: string; username?: string }) => void
  onSessionCancelled?: () => void
}

export function useSessionRealtime({
  sessionId,
  isAuthenticated,
  isParticipant,
  onNewMessage,
  onGameStateChange,
  onTurnChange,
  onSessionUpdated,
  onPlayerKicked,
  onSessionCancelled,
}: UseSessionRealtimeOptions) {
  const socketRef = useRef<Socket | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const onNewMessageRef = useRef(onNewMessage)
  const onGameStateChangeRef = useRef(onGameStateChange)
  const onTurnChangeRef = useRef(onTurnChange)
  const onSessionUpdatedRef = useRef(onSessionUpdated)
  const onPlayerKickedRef = useRef(onPlayerKicked)
  const onSessionCancelledRef = useRef(onSessionCancelled)

  useEffect(() => {
    onNewMessageRef.current = onNewMessage
    onGameStateChangeRef.current = onGameStateChange
    onTurnChangeRef.current = onTurnChange
    onSessionUpdatedRef.current = onSessionUpdated
    onPlayerKickedRef.current = onPlayerKicked
    onSessionCancelledRef.current = onSessionCancelled
  }, [onNewMessage, onGameStateChange, onTurnChange, onSessionUpdated, onPlayerKicked, onSessionCancelled])

  useEffect(() => {
    if (!sessionId || !isAuthenticated) {
      setIsConnected(false)
      return
    }

    const token = api.getToken()
    if (!token) {
      setIsConnected(false)
      return
    }

    const socketUrl =
      typeof window !== 'undefined' && window.location.hostname !== 'localhost'
        ? window.location.origin
        : 'http://localhost:4000'

    const socket = io(socketUrl, {
      auth: (cb) => cb({ token: api.getToken() }),
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    })

    socketRef.current = socket

    socket.on('connect', () => {
      setIsConnected(true)
      socket.emit('session:join', { sessionId })
    })

    socket.on('disconnect', () => {
      setIsConnected(false)
    })

    socket.on('chat:newMessage', (msg: SessionMessage) => {
      onNewMessageRef.current?.(msg)
    })

    socket.on('game:stateChanged', (data: { gameState: Record<string, unknown> }) => {
      if (data?.gameState) {
        onGameStateChangeRef.current?.(data.gameState)
      }
    })

    socket.on('game:turnChanged', (data: { turn: SessionTurnState }) => {
      if (data?.turn) {
        onTurnChangeRef.current?.(data.turn)
      }
    })

    const handleSessionRefresh = () => {
      onSessionUpdatedRef.current?.()
    }

    socket.on('session:playerJoined', handleSessionRefresh)
    socket.on('session:playerLeft', handleSessionRefresh)
    socket.on('session:hostChanged', handleSessionRefresh)
    socket.on('session:statusChanged', handleSessionRefresh)
    socket.on('session:finished', handleSessionRefresh)

    socket.on('session:playerKicked', (payload: { userId: string; username?: string }) => {
      onPlayerKickedRef.current?.(payload)
      onSessionUpdatedRef.current?.()
    })

    socket.on('session:cancelled', () => {
      onSessionCancelledRef.current?.()
    })

    return () => {
      setIsConnected(false)
      socket.emit('session:leave', { sessionId })
      socket.disconnect()
      socketRef.current = null
    }
  }, [sessionId, isAuthenticated])

  const sendChatMessage = useCallback(
    async (content: string) => {
      const trimmed = content.trim()
      if (!trimmed || !isParticipant || !sessionId) return

      const socket = socketRef.current
      if (socket && socket.connected) {
        socket.emit(
          'chat:send',
          { sessionId, content: trimmed },
          async (res: { status: string; message?: SessionMessage }) => {
            if (res.status !== 'ok') {
              // Fallback to HTTP API if socket reject
              try {
                await api.post(`/sessions/${sessionId}/messages`, { content: trimmed })
              } catch {
                // ignore
              }
            }
          }
        )
      } else {
        await api.post(`/sessions/${sessionId}/messages`, { content: trimmed })
      }
    },
    [sessionId, isParticipant]
  )

  const broadcastGameState = useCallback(
    async (gameState: Record<string, unknown>) => {
      if (!isParticipant || !sessionId) return

      const socket = socketRef.current
      if (socket && socket.connected) {
        socket.emit('game:updateState', { sessionId, gameState }, async (res: { status: string }) => {
          if (res.status !== 'ok') {
            api.patch(`/sessions/${sessionId}/state`, { gameState }).catch(() => {})
          }
        })
      } else {
        api.patch(`/sessions/${sessionId}/state`, { gameState }).catch(() => {})
      }
    },
    [sessionId, isParticipant]
  )

  const advanceTurn = useCallback(async () => {
    if (!isParticipant || !sessionId) return

    const socket = socketRef.current
    if (socket && socket.connected) {
      socket.emit('game:nextTurn', { sessionId }, async (res: { status: string }) => {
        if (res.status !== 'ok') {
          api.post(`/sessions/${sessionId}/turn/next`).catch(() => {})
        }
      })
    } else {
      api.post(`/sessions/${sessionId}/turn/next`).catch(() => {})
    }
  }, [sessionId, isParticipant])

  return {
    socket: socketRef.current,
    isConnected,
    sendChatMessage,
    broadcastGameState,
    advanceTurn,
  }
}
