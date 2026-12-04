import { useCallback, useEffect, useRef, useState } from 'react'
import { io, type Socket } from 'socket.io-client'
import { api, ApiError } from '../lib/api'
import type { GroupMessage } from '../types/api'

interface UseGroupChatOptions {
  groupId: string
  isAuthenticated: boolean
  isMember: boolean
}

function mergeMessages(current: GroupMessage[], incoming: GroupMessage[]): GroupMessage[] {
  const messagesById = new Map(current.map((message) => [message.id, message]))
  for (const message of incoming) {
    messagesById.set(message.id, message)
  }
  return [...messagesById.values()].sort(
    (first, second) => new Date(first.createdAt).getTime() - new Date(second.createdAt).getTime()
  )
}

function getSocketUrl(): string {
  return typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? window.location.origin
    : 'http://localhost:4000'
}

function isMembershipDenied(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    error.status === 403 &&
    error.message.includes('Only group members')
  )
}

export function useGroupChat({ groupId, isAuthenticated, isMember }: UseGroupChatOptions) {
  const [messages, setMessages] = useState<GroupMessage[]>([])
  const [messageDraft, setMessageDraft] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [accessRevoked, setAccessRevoked] = useState(false)
  const socketRef = useRef<Socket | null>(null)

  useEffect(() => {
    if (!isAuthenticated || !isMember || !groupId) {
      setMessages([])
      setError(null)
      setIsLoading(false)
      return
    }

    let isActive = true
    setIsLoading(true)
    setError(null)
    setAccessRevoked(false)

    api
      .get<{ messages: GroupMessage[] }>(`/groups/${groupId}/messages`)
      .then((response) => {
        if (isActive) {
          setMessages((current) => mergeMessages(current, response.messages))
        }
      })
      .catch((requestError: unknown) => {
        if (isActive) {
          if (isMembershipDenied(requestError)) {
            setAccessRevoked(true)
          }
          setError(
            requestError instanceof ApiError && requestError.status === 403
              ? 'Přístup ke skupinovému chatu není povolen.'
              : 'Nepodařilo se načíst zprávy. Zkuste to prosím znovu.'
          )
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false)
        }
      })

    const token = api.getToken()
    if (token) {
      const socket = io(getSocketUrl(), {
        auth: (callback) => callback({ token: api.getToken() }),
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 5,
      })
      socketRef.current = socket

      socket.on('connect', () => {
        socket.emit(
          'group:join',
          { groupId },
          (response: { status: string }) => {
            if (isActive && response.status !== 'ok') {
              setError('Nepodařilo se připojit k živému chatu skupiny.')
            }
          }
        )
      })
      socket.on('group:chat:newMessage', (message: GroupMessage) => {
        if (isActive) {
          setMessages((current) => mergeMessages(current, [message]))
        }
      })
      socket.on('group:chat:accessRevoked', (event: { groupId: string }) => {
        if (isActive && event.groupId === groupId) {
          setAccessRevoked(true)
          setMessages([])
        }
      })
    }

    return () => {
      isActive = false
      if (socketRef.current) {
        socketRef.current.emit('group:leave', { groupId })
        socketRef.current.disconnect()
        socketRef.current = null
      }
    }
  }, [groupId, isAuthenticated, isMember])

  const sendMessage = useCallback(async () => {
    const content = messageDraft.trim()
    if (!content || !isAuthenticated || !isMember || isSending) return

    setIsSending(true)
    setError(null)
    try {
      const response = await api.post<{ chatMessage: GroupMessage }>(
        `/groups/${groupId}/messages`,
        { content }
      )
      setMessages((current) => mergeMessages(current, [response.chatMessage]))
      setMessageDraft('')
    } catch (requestError: unknown) {
      if (isMembershipDenied(requestError)) {
        setAccessRevoked(true)
      }
      setError(
        requestError instanceof ApiError && requestError.status === 403
          ? 'Pouze členové skupiny mohou posílat zprávy.'
          : 'Zprávu se nepodařilo odeslat. Zkuste to prosím znovu.'
      )
    } finally {
      setIsSending(false)
    }
  }, [groupId, isAuthenticated, isMember, isSending, messageDraft])

  return {
    messages,
    messageDraft,
    setMessageDraft,
    isLoading,
    isSending,
    error,
    accessRevoked,
    sendMessage,
  }
}
