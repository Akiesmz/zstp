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
  // NLP技术类
  模型: '#6366f1',
  Algorithm: '#f59e0b',
  Tool: '#f97316',
  NLP任务: '#06b6d4',
  数据集: '#8b5cf6',
  指标: '#14b8a6',
  基准: '#0ea5e9',
  论文: '#a855f7',
  // 知识结构类
  概念: '#10b981',
  知识点: '#22d3ee',
  // 人物机构类
  人物: '#f472b6',
  机构: '#84cc16',
  // 文档结构类
  文档块: '#94a3b8',
  章节: '#64748b',
  篇: '#475569',
  // 教学辅助类
  代码示例: '#fb923c',
  练习: '#a78bfa',
  // 其他
  其他实体: '#64748b',
  default: '#94a3b8'
}

export const REL_COLORS: Record<string, string> = {
  // 依赖关系
  基于: '#6366f1',
  使用: '#7c3aed',
  实现于: '#0ea5e9',
  // 演化关系
  演化自: '#10b981',
  启发于: '#22d3ee',
  后续发展: '#14b8a6',
  // 评测关系
  评测于: '#f59e0b',
  优于: '#ef4444',
  训练于: '#f97316',
  // 应用关系
  应用于: '#8b5cf6',
  输入为: '#a855f7',
  输出为: '#ec4899',
  // 来源关系
  由提出: '#f472b6',
  发表在: '#fb923c',
  // 语义关系
  是: '#94a3b8',
  相关于: '#64748b',
  default: '#94a3b8'
}
