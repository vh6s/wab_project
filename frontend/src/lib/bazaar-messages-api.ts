import { api } from './api'
import type { BazaarConversation, BazaarMessage } from '../types/bazaar-messages'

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