import { useState } from 'react'
import { useAppStore } from '../../stores/appStore'
import type { TabType, User, Conversation } from '../../types'

const NAV_ITEMS = [
  { key: 'chat' as TabType, label: '智能问答', emoji: '💬' },
  { key: 'documents' as TabType, label: '文档管理', emoji: '📁' },
  { key: 'knowledge' as TabType, label: '知识图谱', emoji: '🕸️' },
  { key: 'outline' as TabType, label: '文档大纲', emoji: '📋' },
]

interface SidebarProps {
  user: User
  onEditUser: () => void
  onOpenSettings: () => void
  conversations: Conversation[]
  activeConversation: Conversation | null
  onSelectConversation: (conv: Conversation) => void
  onNewConversation: () => void
  onRenameConversation: (id: number, title: string) => void
  onDeleteConversation: (id: number) => void
}

function Avatar({ name, size = 32, fontSize = 13 }: { name: string; size?: number; fontSize?: number }) {
  return (
    <div style={{
      width: size,
      height: size,
      borderRadius: '50%',
      background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize,
      fontWeight: 700,
      color: '#fff',
      flexShrink: 0
    }}>
      {name?.[0] || '用'}
    </div>
  )
}

export function Sidebar({
  user,
  onEditUser,
  onOpenSettings,
  conversations,
  activeConversation,
  onSelectConversation,
  onNewConversation,
  onRenameConversation,
  onDeleteConversation,
}: SidebarProps) {
  const { currentTab, setCurrentTab } = useAppStore()
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [hoveredId, setHoveredId] = useState<number | null>(null)

  const commitRename = (id: number) => {
    if (editTitle.trim()) {
      onRenameConversation(id, editTitle.trim())
    }
    setEditingId(null)
  }

  return (
    <aside style={{
      width: 224,
      background: '#fff',
      borderRight: '1px solid #eaecf0',
      display: 'flex',
      flexDirection: 'column',
      flexShrink: 0
    }}>
      {/* Logo */}
      <div style={{ padding: '16px', borderBottom: '1px solid #f1f5f9', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{
          width: 34,
          height: 34,
          borderRadius: 9,
          background: 'linear-gradient(140deg, #1e1b4b, #312e81, #4f46e5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}>
          <svg viewBox="0 0 28 28" fill="none" width="20" height="20">
            <circle cx="14" cy="6" r="3" fill="#a5b4fc"/>
            <circle cx="6" cy="21" r="3" fill="#6ee7b7"/>
            <circle cx="22" cy="21" r="3" fill="#60a5fa"/>
            <line x1="14" y1="9" x2="6" y2="18" stroke="#c7d2fe" strokeWidth="1.5"/>
            <line x1="14" y1="9" x2="22" y2="18" stroke="#c7d2fe" strokeWidth="1.5"/>
            <line x1="6" y1="21" x2="22" y2="21" stroke="#c7d2fe" strokeWidth="1.5"/>
          </svg>
        </div>
        <div>
          <div style={{ fontFamily: "'Noto Serif SC', serif", fontSize: 11, fontWeight: 600, color: '#1e2433', lineHeight: 1.3 }}>
            知识图谱问答助手
          </div>
          <div style={{ fontSize: 9.5, color: '#94a3b8', marginTop: 2, letterSpacing: '0.05em' }}>
            KG · Intelligent Q&A
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav style={{ padding: '10px 10px 0' }}>
        {NAV_ITEMS.map(({ key, label, emoji }) => (
          <div
            key={key}
            onClick={() => setCurrentTab(key)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 9,
              padding: '9px 12px',
              borderRadius: 10,
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: currentTab === key ? 500 : 400,
              color: currentTab === key ? '#4f46e5' : '#6b7280',
              background: currentTab === key ? '#eef2ff' : 'transparent',
              transition: 'all .15s',
              marginBottom: 2,
              userSelect: 'none'
            }}
            onMouseEnter={(e) => { if (currentTab !== key) e.currentTarget.style.background = '#f9fafb'; }}
            onMouseLeave={(e) => { if (currentTab !== key) e.currentTarget.style.background = 'transparent'; }}
          >
            <span style={{ fontSize: 14, lineHeight: 1, flexShrink: 0 }}>{emoji}</span>
            <span>{label}</span>
            {currentTab === key && (
              <div style={{ marginLeft: 'auto', width: 6, height: 6, borderRadius: '50%', background: '#4f46e5' }} />
            )}
          </div>
        ))}
      </nav>

      {/* Chat History */}
      {currentTab === 'chat' && (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', marginTop: 12 }}>
          <div style={{ padding: '0 10px 6px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 10, fontWeight: 600, color: '#c4cdd6', letterSpacing: '0.07em', textTransform: 'uppercase' }}>
              对话历史
            </span>
            <button
              onClick={onNewConversation}
              style={{
                width: 22,
                height: 22,
                borderRadius: 6,
                border: '1.5px solid #e5e7eb',
                background: '#fafafa',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14,
                color: '#9ca3af',
                transition: 'all .15s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = '#eef2ff';
                e.currentTarget.style.color = '#4f46e5';
                e.currentTarget.style.borderColor = '#c7d2fe';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = '#fafafa';
                e.currentTarget.style.color = '#9ca3af';
                e.currentTarget.style.borderColor = '#e5e7eb';
              }}
            >
              +
            </button>
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '0 10px' }}>
            {conversations.map((conv) => (
              <div
                key={conv.id}
                onClick={() => !editingId && onSelectConversation(conv)}
                onMouseEnter={() => setHoveredId(conv.id)}
                onMouseLeave={() => setHoveredId(null)}
                style={{
                  padding: '8px 10px',
                  borderRadius: 9,
                  cursor: 'pointer',
                  marginBottom: 2,
                  background: activeConversation?.id === conv.id ? '#eef2ff' : hoveredId === conv.id ? '#f8fafc' : 'transparent',
                  transition: 'background .12s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke={activeConversation?.id === conv.id ? '#4f46e5' : '#cbd5e1'} strokeWidth="1.8" strokeLinecap="round" width="12" height="12" style={{ flexShrink: 0 }}>
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                </svg>
                {editingId === conv.id ? (
                  <input
                    autoFocus
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    onBlur={() => commitRename(conv.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitRename(conv.id);
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      flex: 1,
                      fontSize: 12.5,
                      border: 'none',
                      outline: 'none',
                      background: 'transparent',
                      fontFamily: 'inherit',
                      color: '#1e2433'
                    }}
                  />
                ) : (
                  <span style={{
                    flex: 1,
                    fontSize: 12.5,
                    color: activeConversation?.id === conv.id ? '#4f46e5' : '#64748b',
                    fontWeight: activeConversation?.id === conv.id ? 500 : 400,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}>
                    {conv.title}
                  </span>
                )}
                {(hoveredId === conv.id || activeConversation?.id === conv.id) && !editingId && (
                  <div style={{ display: 'flex', gap: 1, flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => { setEditingId(conv.id); setEditTitle(conv.title); }}
                      title="重命名"
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 5,
                        border: 'none',
                        background: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 10,
                        color: '#94a3b8',
                        transition: 'all .12s'
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = '#e0e7ff'; e.currentTarget.style.color = '#4f46e5'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = '#94a3b8'; }}
                    >
                      ✏
                    </button>
                    <button
                      onClick={() => onDeleteConversation(conv.id)}
                      title="删除"
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: 5,
                        border: 'none',
                        background: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 10,
                        color: '#94a3b8',
                        transition: 'all .12s'
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = '#fee2e2'; e.currentTarget.style.color = '#ef4444'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = '#94a3b8'; }}
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
      {currentTab !== 'chat' && <div style={{ flex: 1 }} />}

      {/* User Panel */}
      <div style={{ position: 'relative' }}>
        <div
          onClick={() => setShowUserMenu((o) => !o)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 9,
            padding: '12px 14px',
            borderTop: '1px solid #f1f5f9',
            cursor: 'pointer',
            transition: 'background .15s',
            background: showUserMenu ? '#f8fafc' : 'transparent'
          }}
        >
          <Avatar name={user.name} size={32} fontSize={13} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#1e2433', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user.name}
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8' }}>{user.role}</div>
          </div>
          <svg viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" width="13" height="13">
            <circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>
          </svg>
        </div>
        {showUserMenu && (
          <div style={{
            position: 'absolute',
            bottom: 'calc(100% + 6px)',
            left: 10,
            right: 10,
            background: '#fff',
            border: '1px solid #e5e7eb',
            borderRadius: 12,
            boxShadow: '0 8px 32px rgba(0,0,0,.12)',
            overflow: 'hidden',
            animation: 'slideUp .15s ease',
            zIndex: 500
          }}>
            <div style={{ padding: '14px', borderBottom: '1px solid #f5f5f5', display: 'flex', gap: 10, alignItems: 'center' }}>
              <Avatar name={user.name} size={40} fontSize={16} />
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#1e2433' }}>{user.name}</div>
                <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 1 }}>{user.email}</div>
              </div>
            </div>
            {[
              { icon: '✏️', label: '编辑资料', act: () => { onEditUser(); setShowUserMenu(false); } },
              { icon: '⚙️', label: '系统设置', act: () => { onOpenSettings(); setShowUserMenu(false); } }
            ].map((item) => (
              <button
                key={item.label}
                onClick={item.act}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '10px 14px',
                  fontSize: 13,
                  color: '#374151',
                  cursor: 'pointer',
                  border: 'none',
                  background: 'none',
                  width: '100%',
                  textAlign: 'left',
                  fontFamily: 'inherit'
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = '#f8f9fa'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
              >
                {item.icon} {item.label}
              </button>
            ))}
            <div style={{ height: 1, background: '#f5f5f5' }} />
            <button
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '10px 14px',
                fontSize: 13,
                color: '#ef4444',
                cursor: 'pointer',
                border: 'none',
                background: 'none',
                width: '100%',
                textAlign: 'left',
                fontFamily: 'inherit'
              }}
              onMouseEnter={(e) => e.currentTarget.style.background = '#fff5f5'}
              onMouseLeave={(e) => e.currentTarget.style.background = 'none'}
            >
              🚪 退出登录
            </button>
          </div>
        )}
      </div>
    </aside>
  )
}

export { Avatar }
