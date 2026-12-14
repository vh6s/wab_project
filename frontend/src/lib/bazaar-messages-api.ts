import { api } from './api'
import type {
  BazaarChatSummary,
  BazaarConversation,
  BazaarMessage,
  BazaarUnreadNotifications,
} from '../types/bazaar-messages'

export async function fetchMessages(listingId: string, buyerId?: string): Promise<BazaarMessage[]> {
  const data = await api.get<{ items: BazaarMessage[] }>(`/bazaar/${listingId}/messages`, { buyerId })
  return data.items
}

export async function postMessage(
  listingId: string,
  content: string,
  buyerId?: string
): Promise<BazaarMessage> {
  const data = await api.post<{ message: BazaarMessage }>(`/bazaar/${listingId}/messages`, {
    content,
    ...(buyerId ? { buyerId } : {}),
  })
  return data.message
}

export async function fetchConversations(listingId: string): Promise<BazaarConversation[]> {
  const data = await api.get<{ items: BazaarConversation[] }>(`/bazaar/${listingId}/conversations`)
  return data.items
}

export function fetchChatSummary(listingId: string): Promise<BazaarChatSummary> {
  return api.get<BazaarChatSummary>(`/bazaar/${listingId}/chat-summary`)
}

export function fetchUnreadNotifications(): Promise<BazaarUnreadNotifications> {
  return api.get<BazaarUnreadNotifications>('/bazaar/messages/unread')
}