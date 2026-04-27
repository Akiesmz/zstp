import { useAppStore } from '../../stores/appStore'
import type { TabType } from '../../types'

const NAV_ITEMS = [
  { key: 'chat' as TabType, label: '智能问答', emoji: '💬' },
  { key: 'documents' as TabType, label: '文档管理', emoji: '📁' },
  { key: 'knowledge' as TabType, label: '知识图谱', emoji: '🕸️' },
  { key: 'outline' as TabType, label: '文档大纲', emoji: '📋' },
]

const PAGE_META: Record<TabType, { title: string; sub: string }> = {
  chat: { title: '智能问答', sub: '基于知识图谱的多轮对话' },
  documents: { title: '文档管理', sub: '管理您的知识库文档' },
  knowledge: { title: '知识图谱', sub: '探索实体关系网络' },
  outline: { title: '文档大纲', sub: '浏览文档结构与内容' },
}

export function TopBar() {
  const { currentTab, setCurrentTab } = useAppStore()
  const meta = PAGE_META[currentTab]

  return (
    <div style={{
      height: 52,
      background: '#fff',
      borderBottom: '1px solid #eaecf0',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 24px',
      flexShrink: 0
    }}>
      <div>
        <span style={{ fontSize: 15, fontWeight: 600, color: '#1e2433' }}>{meta.title}</span>
        <span style={{ fontSize: 12, color: '#94a3b8', marginLeft: 10 }}>{meta.sub}</span>
      </div>
      <div style={{ display: 'flex', gap: 2 }}>
        {NAV_ITEMS.map(({ key, label, emoji }) => (
          <button
            key={key}
            onClick={() => setCurrentTab(key)}
            style={{
              padding: '5px 12px',
              borderRadius: 8,
              border: 'none',
              background: currentTab === key ? '#eef2ff' : 'transparent',
              color: currentTab === key ? '#4f46e5' : '#9ca3af',
              fontSize: 12,
              fontWeight: currentTab === key ? 500 : 400,
              cursor: 'pointer',
              fontFamily: 'inherit',
              transition: 'all .15s'
            }}
            onMouseEnter={(e) => { if (currentTab !== key) e.currentTarget.style.background = '#f8fafc'; }}
            onMouseLeave={(e) => { if (currentTab !== key) e.currentTarget.style.background = 'transparent'; }}
          >
            {emoji} {label}
          </button>
        ))}
      </div>
    </div>
  )
}
