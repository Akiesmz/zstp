export interface KGNode {
  id: string
  label: string
  aliases: string[]
  type: string
  description: string
  doc_id?: number
}

export interface KGEdge {
  source: string
  target: string
  label: string
  confidence: number
  evidence: string
}

export interface KGResponse {
  nodes: KGNode[]
  edges: KGEdge[]
}

export interface Document {
  id: number
  name: string
  size: number
  file_path: string
  status: 'pending' | 'processing' | 'ready' | 'error'
  chunks_count: number
  progress: number
  created_at: string
  error_message?: string
}

export interface SourceReference {
  idx: number
  doc: string
  section: string
  page: number
  score: number
  text: string
}

export interface ChatMessage {
  id: number
  role: 'user' | 'assistant'
  content: string
  time: string
  refs?: SourceReference[]
  graph?: KGResponse
}

export interface Conversation {
  id: number
  title: string
  time: string
}

export interface OutlineSection {
  id: string
  title: string
  sub: string[]
}

export interface OutlineResponse {
  doc_id: number
  doc_name: string
  sections: OutlineSection[]
}

export interface ChatResponse {
  answer: string
  refs: SourceReference[]
  graph?: KGResponse
  conversation_id: number
}

export interface User {
  name: string
  email: string
  role: string
  avatar: string | null
}

export type TabType = 'chat' | 'documents' | 'knowledge' | 'outline'

export const TYPE_COLORS: Record<string, string> = {
  Model: '#6366f1',
  Concept: '#10b981',
  Algorithm: '#f59e0b',
  Task: '#06b6d4',
  Dataset: '#8b5cf6',
  default: '#64748b'
}

export const REL_COLORS: Record<string, string> = {
  使用: '#6366f1',
  包含: '#10b981',
  属于: '#f59e0b',
  扩展: '#06b6d4',
  优于: '#ef4444',
  解决: '#8b5cf6',
  基于: '#f97316',
  衍生: '#ec4899',
  支撑: '#14b8a6',
  应用: '#a855f7',
  增强: '#0ea5e9',
  default: '#94a3b8'
}
