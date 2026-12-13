export interface BazaarPerson {
  id: string
  username: string
  avatarUrl: string | null
}

export interface BazaarMessage {
  id: string
  listingId: string
  buyerId: string
  senderId: string
  content: string
  createdAt: string
  sender: BazaarPerson
}

export interface BazaarConversation {
  buyer: BazaarPerson
  lastMessage: {
    content: string
    createdAt: string
  }
}