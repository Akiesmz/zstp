import { create } from 'zustand'
import type { Document, Conversation, ChatMessage, KGResponse, TabType, User } from '../types'

interface AppState {
  // UI State
  currentTab: TabType
  setCurrentTab: (tab: TabType) => void

  // User
  user: User
  setUser: (user: User) => void

  // Documents
  documents: Document[]
  setDocuments: (docs: Document[] | ((prev: Document[]) => Document[])) => void
  addDocument: (doc: Document) => void
  updateDocument: (id: number, updates: Partial<Document>) => void
  removeDocument: (id: number) => void

  // Conversations
  conversations: Conversation[]
  setConversations: (convs: Conversation[] | ((prev: Conversation[]) => Conversation[])) => void
  addConversation: (conv: Conversation) => void
  removeConversation: (id: number) => void
  activeConversation: Conversation | null
  setActiveConversation: (conv: Conversation | null) => void

  // Messages
  messages: ChatMessage[]
  setMessages: (msgs: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => void
  addMessage: (msg: ChatMessage) => void

  // Knowledge Graph
  knowledgeGraph: KGResponse | null
  setKnowledgeGraph: (kg: KGResponse | null) => void

  // Selected
  selectedMessage: ChatMessage | null
  setSelectedMessage: (msg: ChatMessage | null) => void
  selectedNode: any | null
  setSelectedNode: (node: any | null) => void

  // Outline
  pendingOutlineDocId: number | null
  setPendingOutlineDocId: (id: number | null) => void
}

export const useAppStore = create<AppState>((set) => ({
  // UI State
  currentTab: 'chat',
  setCurrentTab: (tab) => set({ currentTab: tab }),

  // User
  user: { name: '张研究员', email: 'zhang@lab.edu.cn', role: '研究员', avatar: null },
  setUser: (user) => set({ user }),

  // Documents
  documents: [],
  setDocuments: (docs) => set((state) => ({ documents: typeof docs === 'function' ? docs(state.documents) : docs })),
  addDocument: (doc) => set((state) => ({ documents: [doc, ...state.documents] })),
  updateDocument: (id, updates) => set((state) => ({
    documents: state.documents.map(d => d.id === id ? { ...d, ...updates } : d)
  })),
  removeDocument: (id) => set((state) => ({
    documents: state.documents.filter(d => d.id !== id)
  })),

  // Conversations
  conversations: [],
  setConversations: (convs) => set((state) => ({ conversations: typeof convs === 'function' ? convs(state.conversations) : convs })),
  addConversation: (conv) => set((state) => ({
    conversations: [conv, ...state.conversations]
  })),
  removeConversation: (id) => set((state) => ({
    conversations: state.conversations.filter(c => c.id !== id)
  })),
  activeConversation: null,
  setActiveConversation: (conv) => set({ activeConversation: conv }),

  // Messages
  messages: [],
  setMessages: (msgs) => set((state) => ({ messages: typeof msgs === 'function' ? msgs(state.messages) : msgs })),
  addMessage: (msg) => set((state) => ({ messages: [...state.messages, msg] })),

  // Knowledge Graph
  knowledgeGraph: null,
  setKnowledgeGraph: (kg) => set({ knowledgeGraph: kg }),

  // Selected
  selectedMessage: null,
  setSelectedMessage: (msg) => set({ selectedMessage: msg }),
  selectedNode: null,
  setSelectedNode: (node) => set({ selectedNode: node }),

  // Outline
  pendingOutlineDocId: null,
  setPendingOutlineDocId: (id) => set({ pendingOutlineDocId: id }),
}))
