import axios from 'axios'
import type {
  Document,
  ChatMessage,
  KGResponse,
  OutlineResponse,
  ChatResponse,
  User
} from '../types'

const client = axios.create({
  baseURL: 'http://localhost:8000',
  timeout: 1600000
})

// Documents API
export const documentsApi = {
  list: () => client.get<Document[]>('/api/documents').then(r => r.data),

  upload: (file: File, password?: string) => {
    const formData = new FormData()
    formData.append('file', file)
    if (password) formData.append('password', password)
    return client.post<Document>('/api/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }).then(r => r.data)
  },

  retry: (docId: number, password: string) =>
    client.post<Document>(`/api/documents/retry/${docId}?password=${password}`).then(r => r.data),

  getStatus: (docId: number) =>
    client.get<{ id: number; status: string; progress: number; chunks_count: number; error_message?: string }>(`/api/documents/${docId}/status`).then(r => r.data),

  delete: (docId: number) =>
    client.delete(`/api/documents/${docId}`).then(r => r.data)
}

// Chat API
export const chatApi = {
  ask: (question: string, convId?: number) =>
    client.get<ChatResponse>('/api/chat/ask', {
      params: { q: question, conv_id: convId }
    }).then(r => r.data),

  listConversations: () =>
    client.get<{ id: number; title: string; time: string }[]>('/api/chat/conversations').then(r => r.data),

  getMessages: (convId: number) =>
    client.get<ChatMessage[]>(`/api/chat/conversations/${convId}/messages`).then(r => r.data),

  createConversation: (title: string) =>
    client.post<{ id: number; title: string; time: string }>('/api/chat/conversations', null, {
      params: { title }
    }).then(r => r.data),

  deleteConversation: (convId: number) =>
    client.delete(`/api/chat/conversations/${convId}`).then(r => r.data)
}

// Knowledge Graph API
export const knowledgeApi = {
  getGraph: () =>
    client.get<KGResponse>('/api/knowledge/graph').then(r => r.data),

  getDocGraph: (docId: number) =>
    client.get<KGResponse>(`/api/knowledge/graph/doc/${docId}`).then(r => r.data),

  getNode: (nodeId: string) =>
    client.get<{ node: any; connected: any[] }>(`/api/knowledge/node/${nodeId}`).then(r => r.data),

  search: (q: string, nodeType?: string) =>
    client.get<{ nodes: any[]; count: number }>('/api/knowledge/search', {
      params: { q, node_type: nodeType }
    }).then(r => r.data)
}

// Outline API
export const outlineApi = {
  getOutline: (docId: number) =>
    client.get<OutlineResponse>(`/api/outline/${docId}`).then(r => r.data)
}

// User API
export const userApi = {
  getProfile: () =>
    client.get<User>('/api/user/profile').then(r => r.data),

  updateProfile: (data: Partial<User>) =>
    client.put<User>('/api/user/profile', data).then(r => r.data)
}

// System Config API
export interface SystemConfig {
  api_key: string
  api_url: string
  llm_model: string
  chunk_size: number
  chunk_overlap: number
  embedding_model: string
}

export const systemApi = {
  getConfig: () =>
    client.get<SystemConfig>('/api/system/config').then(r => r.data),

  updateConfig: (data: Partial<SystemConfig>) =>
    client.put('/api/system/config', data).then(r => r.data)
}

export default client
