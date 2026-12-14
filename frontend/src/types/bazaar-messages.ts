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
  readAt: string | null
  createdAt: string
  sender: BazaarPerson
}

export interface BazaarConversation {
  buyer: BazaarPerson
  lastMessage: {
    content: string
    createdAt: string
  }
  unreadCount: number
}

export interface BazaarChatSummary {
  role: 'seller' | 'buyer'
  unreadCount: number
  hasThread: boolean
  conversationCount: number
}

export interface BazaarUnreadThread {
  role: 'seller' | 'buyer'
  listing: {
    id: string
    title: string
  }
  buyer: BazaarPerson
  sender: BazaarPerson
  unreadCount: number
  lastMessage: {
    content: string
    createdAt: string
  }
}

export interface BazaarUnreadNotifications {
  total: number
  items: BazaarUnreadThread[]
}