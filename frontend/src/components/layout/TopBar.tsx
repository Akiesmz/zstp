import { useAppStore } from '../../stores/appStore'
import type { TabType } from '../../types'

const PAGE_META: Record<TabType, { title: string; sub: string }> = {
  chat: { title: '智能问答', sub: '基于知识图谱的多轮对话' },
  documents: { title: '文档管理', sub: '管理您的知识库文档' },
  knowledge: { title: '知识图谱', sub: '探索实体关系网络' },
  outline: { title: '文档大纲', sub: '浏览文档结构与内容' },
}

export function TopBar() {
  const currentTab = useAppStore(s => s.currentTab)
  const meta = PAGE_META[currentTab]

  return (
    <div style={{
      height: 52,
      background: '#fff',
      borderBottom: '1px solid #eaecf0',
      display: 'flex',
      alignItems: 'center',
      padding: '0 24px',
      flexShrink: 0
    }}>
      <span style={{ fontSize: 15, fontWeight: 600, color: '#1e2433' }}>{meta.title}</span>
      <span style={{ fontSize: 12, color: '#94a3b8', marginLeft: 10 }}>{meta.sub}</span>
    </div>
  )
}
