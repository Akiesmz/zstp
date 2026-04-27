import { useState, useRef, useEffect } from 'react'
import { chatApi } from '../../api/client'
import type { ChatMessage, User, Conversation } from '../../types'
import { ChatMessageItem, SourceCard } from './ChatMessage'
import { LocalGraph } from './LocalGraph'

interface ChatPanelProps {
  user: User
  conversations: Conversation[]
  activeConversation: Conversation | null
  onSelectConversation: (conv: Conversation) => void
  onNewConversation: () => void
  onRenameConversation: (id: number, title: string) => void
  onDeleteConversation: (id: number) => void
  messages: ChatMessage[]
  onMessagesChange: (msgs: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => void
}

export function ChatPanel({
  user,
  activeConversation,
  messages,
  onMessagesChange,
}: ChatPanelProps) {
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [selectedMsg, setSelectedMsg] = useState<ChatMessage | null>(null)
  const [activeRef, setActiveRef] = useState<number | null>(null)
  const [rightTab, setRightTab] = useState<'refs' | 'graph'>('refs')
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  useEffect(() => {
    if (messages.length > 0) {
      const lastMsg = messages[messages.length - 1]
      if (lastMsg.role === 'assistant') {
        setSelectedMsg(lastMsg)
      }
    }
  }, [messages])

  const handleRefClick = (n: number) => {
    setActiveRef((p) => p === n ? null : n)
    setRightTab('refs')
  }

  const handleSend = async () => {
    if (!input.trim() || loading) return

    const userMsg: ChatMessage = {
      id: Date.now(),
      role: 'user',
      content: input,
      time: new Date().toLocaleTimeString('zh', { hour: '2-digit', minute: '2-digit' })
    }

    onMessagesChange(msgs => [...msgs, userMsg])
    setInput('')
    setLoading(true)

    try {
      const response = await chatApi.ask(input, activeConversation?.id)

      const assistantMsg: ChatMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        content: response.answer,
        time: new Date().toLocaleTimeString('zh', { hour: '2-digit', minute: '2-digit' }),
        refs: response.refs,
        graph: response.graph
      }

      onMessagesChange(msgs => [...msgs, assistantMsg])
      setSelectedMsg(assistantMsg)
    } catch (error) {
      const errorMsg: ChatMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        content: '抱歉，发生了错误，请稍后重试。',
        time: new Date().toLocaleTimeString('zh', { hour: '2-digit', minute: '2-digit' })
      }
      onMessagesChange(msgs => [...msgs, errorMsg])
    } finally {
      setLoading(false)
    }
  }

  const activeRefs = selectedMsg?.refs || []
  const activeGraph = selectedMsg?.graph || null

  return (
    <div style={{ display: 'flex', height: '100%', overflow: 'hidden' }}>
      {/* Messages */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRight: '1px solid #eaecf0' }}>
        {/* Header */}
        <div style={{
          height: 50,
          padding: '0 20px',
          borderBottom: '1px solid #f1f5f9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
          background: '#fff'
        }}>
          <div style={{
            fontSize: 13.5,
            fontWeight: 600,
            color: '#1e2433',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: 360
          }}>
            {activeConversation?.title || '选择对话'}
          </div>
          <div style={{ display: 'flex', gap: 5 }}>
            <button
              title="清空对话"
              onClick={() => { onMessagesChange([]); setSelectedMsg(null); }}
              style={{
                width: 28,
                height: 28,
                borderRadius: 7,
                border: '1px solid #e5e7eb',
                background: 'none',
                cursor: 'pointer',
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all .15s'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = '#fee2e2'; e.currentTarget.style.borderColor = '#fecaca'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'none'; e.currentTarget.style.borderColor = '#e5e7eb'; }}
            >
              🗑
            </button>
          </div>
        </div>

        {/* Messages list */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px 22px' }}>
          {messages.map((msg, i) => (
            <div key={msg.id} style={{ marginBottom: 18, animation: 'msgIn .3s ease both', animationDelay: `${i * 0.04}s` }}>
              <ChatMessageItem
                msg={msg}
                userName={user.name}
                userAvatar={user.avatar}
                selected={selectedMsg?.id === msg.id}
                onSelect={() => { setSelectedMsg(msg); setActiveRef(null); }}
                activeRef={selectedMsg?.id === msg.id ? activeRef : null}
                onRefClick={handleRefClick}
              />
            </div>
          ))}
          {loading && (
            <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
              <div style={{
                width: 30,
                height: 30,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #10b981, #059669)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 14
              }}>
                🤖
              </div>
              <div style={{
                padding: '13px 17px',
                borderRadius: '4px 14px 14px 14px',
                background: '#f8fafc',
                border: '1.5px solid #e5e7eb',
                display: 'flex',
                gap: 5,
                alignItems: 'center'
              }}>
                {[0, 1, 2].map((i) => (
                  <div key={i} style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: '#a5b4fc',
                    animation: `bounce .9s ${i * 0.18}s infinite`
                  }} />
                ))}
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div style={{ padding: '10px 18px 14px', borderTop: '1px solid #f1f5f9', flexShrink: 0 }}>
          <div
            style={{
              display: 'flex',
              gap: 9,
              alignItems: 'flex-end',
              background: '#f8fafc',
              borderRadius: 12,
              border: '1.5px solid #e5e7eb',
              padding: '9px 11px',
              transition: 'border-color .15s'
            }}
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={2}
              placeholder="输入问题，按 Enter 发送…"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  handleSend()
                }
              }}
              style={{
                flex: 1,
                border: 'none',
                background: 'transparent',
                resize: 'none',
                outline: 'none',
                fontSize: 13.5,
                color: '#1e2433',
                fontFamily: 'inherit',
                lineHeight: 1.65
              }}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || loading}
              style={{
                width: 34,
                height: 34,
                borderRadius: 8,
                border: 'none',
                cursor: input.trim() && !loading ? 'pointer' : 'default',
                background: input.trim() && !loading ? '#4f46e5' : '#e5e7eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                transition: 'all .15s',
                boxShadow: input.trim() && !loading ? '0 3px 10px rgba(79,70,229,.35)' : 'none'
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke={input.trim() && !loading ? '#fff' : '#94a3b8'} strokeWidth="2.5" strokeLinecap="round" width="14" height="14">
                <line x1="22" y1="2" x2="11" y2="13"/>
                <polygon points="22 2 15 22 11 13 2 9 22 2"/>
              </svg>
            </button>
          </div>
          <div style={{ fontSize: 10.5, color: '#c4cdd6', marginTop: 5, textAlign: 'center' }}>
            Enter 发送 · Shift+Enter 换行 · 点击回答查看溯源
          </div>
        </div>
      </div>

      {/* Right panel */}
      <div style={{ width: 320, display: 'flex', flexDirection: 'column', background: '#fafbfc', flexShrink: 0 }}>
        {/* Tabs */}
        <div style={{ display: 'flex', borderBottom: '1px solid #eaecf0', background: '#fff', flexShrink: 0 }}>
          {([
            { k: 'refs' as const, l: '📄 原文溯源' },
            { k: 'graph' as const, l: '🕸️ 局部图谱' },
          ] as const).map((t) => (
            <button
              key={t.k}
              onClick={() => setRightTab(t.k)}
              style={{
                flex: 1,
                padding: '12px 0',
                fontSize: 12,
                fontWeight: rightTab === t.k ? 600 : 400,
                color: rightTab === t.k ? '#4f46e5' : '#64748b',
                border: 'none',
                background: 'none',
                cursor: 'pointer',
                borderBottom: `2.5px solid ${rightTab === t.k ? '#4f46e5' : 'transparent'}`,
                transition: 'all .15s',
                fontFamily: 'inherit'
              }}
            >
              {t.l}
            </button>
          ))}
        </div>

        {/* Context bar */}
        {selectedMsg?.role === 'assistant' && (
          <div style={{
            padding: '8px 12px',
            background: '#f5f3ff',
            borderBottom: '1px solid #ede9fe',
            fontSize: 11,
            color: '#7c3aed',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            flexShrink: 0
          }}>
            <div style={{ width: 5, height: 5, borderRadius: '50%', background: '#7c3aed' }} />
            已选回答 · {activeRefs.length} 个来源
            {activeRef && (
              <span style={{ marginLeft: 'auto', background: '#ede9fe', padding: '1px 7px', borderRadius: 99, fontWeight: 600, fontSize: 10.5 }}>
                引用[{activeRef}]高亮
              </span>
            )}
          </div>
        )}

        {/* Content */}
        {rightTab === 'refs' && (
          <div style={{ flex: 1, overflowY: 'auto', padding: '10px 10px' }}>
            {activeRefs.length === 0 ? (
              <div style={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                color: '#c4cdd6',
                paddingTop: 40
              }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="32" height="32">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                </svg>
                <div style={{ fontSize: 12 }}>点击助手回答</div>
                <div style={{ fontSize: 11 }}>查看原文溯源</div>
              </div>
            ) : (
              <>
                <div style={{ fontSize: 10.5, color: '#94a3b8', marginBottom: 8, fontWeight: 500 }}>
                  点击 [n] 高亮对应原文卡片
                </div>
                {activeRefs.map((r) => (
                  <SourceCard
                    key={r.idx}
                    r={r}
                    active={activeRef === r.idx}
                    onActivate={() => setActiveRef(r.idx)}
                  />
                ))}
              </>
            )}
          </div>
        )}

        {rightTab === 'graph' && (
          <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <LocalGraph graph={activeGraph} />
            {!activeGraph && (
              <div style={{ padding: '0 12px 14px' }}>
                <div style={{
                  background: '#f8fafc',
                  borderRadius: 10,
                  padding: '11px 13px',
                  fontSize: 12,
                  color: '#64748b',
                  lineHeight: 1.65,
                  border: '1px solid #e5e7eb'
                }}>
                  💡 点击带有图谱的回答，即可查看该回答涉及的局部知识图谱，支持力导向、辐射、层级三种布局。
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
