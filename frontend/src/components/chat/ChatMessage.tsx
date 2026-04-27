import { useState } from 'react'
import type { SourceReference } from '../../types'
import { Avatar } from '../layout/Sidebar'

interface MsgContentProps {
  content: string
  refs?: SourceReference[]
  activeRef: number | null
  onRefClick: (n: number) => void
}

function RefChip({ n, active, onClick }: { n: number; active: boolean; onClick: () => void }) {
  return (
    <sup
      onClick={onClick}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 16,
        height: 16,
        borderRadius: '50%',
        fontSize: 9,
        fontWeight: 700,
        background: active ? '#4f46e5' : '#e0e7ff',
        color: active ? '#fff' : '#4f46e5',
        cursor: 'pointer',
        margin: '0 1px',
        verticalAlign: 'super',
        transition: 'all .15s',
        lineHeight: 1,
        boxShadow: active ? '0 2px 6px rgba(79,70,229,.4)' : 'none'
      }}
    >
      {n}
    </sup>
  )
}

export function MsgContent({ content, activeRef, onRefClick }: MsgContentProps) {
  const parts = content.split(/\[(\d+)\]/g)

  return (
    <div style={{ fontSize: 14, lineHeight: 1.78, color: '#1e2433' }}>
      {parts.map((part, i) => {
        if (i % 2 === 1) {
          const n = parseInt(part)
          return <RefChip key={i} n={n} active={activeRef === n} onClick={() => onRefClick(n)} />
        }
        return part.split(/(\*\*[^*]+\*\*)/g).map((seg, j) => {
          if (seg.startsWith('**') && seg.endsWith('**')) {
            return <strong key={j} style={{ color: '#0f172a', fontWeight: 600 }}>{seg.slice(2, -2)}</strong>
          }
          return seg.split('\n').map((ln, k, arr) => (
            <span key={k}>
              {ln}
              {k < arr.length - 1 ? <br /> : null}
            </span>
          ))
        })
      })}
    </div>
  )
}

interface SourceCardProps {
  r: SourceReference
  active: boolean
  onActivate: () => void
}

export function SourceCard({ r, active, onActivate }: SourceCardProps) {
  const [open, setOpen] = useState(false)

  return (
    <div
      onClick={() => { setOpen((o) => !o); onActivate(); }}
      style={{
        border: `1.5px solid ${active ? '#6366f1' : '#e5e7eb'}`,
        borderRadius: 10,
        marginBottom: 8,
        cursor: 'pointer',
        background: active ? '#f5f3ff' : '#fff',
        transition: 'all .2s',
        boxShadow: active ? '0 2px 12px rgba(99,102,241,.15)' : '0 1px 3px rgba(0,0,0,.04)'
      }}
    >
      <div style={{ padding: '10px 12px', display: 'flex', alignItems: 'flex-start', gap: 8 }}>
        <div style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          background: '#eef2ff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          fontSize: 10,
          fontWeight: 700,
          color: '#4f46e5'
        }}>
          {r.idx}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            fontSize: 12,
            fontWeight: 600,
            color: '#1e2433',
            marginBottom: 2,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}>
            {r.doc}
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8' }}>{r.section} · p.{r.page}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
          <div style={{ width: 40, height: 4, borderRadius: 99, background: '#e5e7eb', overflow: 'hidden' }}>
            <div style={{ width: `${r.score * 100}%`, height: '100%', background: 'linear-gradient(90deg, #6366f1, #8b5cf6)', borderRadius: 99 }} />
          </div>
          <span style={{ fontSize: 10, color: '#6366f1', fontWeight: 600 }}>{Math.round(r.score * 100)}%</span>
        </div>
      </div>
      {open && (
        <div style={{ padding: '0 12px 12px' }}>
          <div style={{
            background: active ? '#ede9fe' : '#f8fafc',
            borderRadius: 8,
            padding: '10px 12px',
            fontSize: 12.5,
            color: '#374151',
            lineHeight: 1.75,
            borderLeft: `3px solid ${active ? '#6366f1' : '#d1d5db'}`
          }}>
            {r.text}
          </div>
        </div>
      )}
    </div>
  )
}

interface ChatMessageProps {
  msg: {
    id: number
    role: 'user' | 'assistant'
    content: string
    time: string
    refs?: SourceReference[]
    graph?: any
  }
  userName: string
  userAvatar?: string | null
  selected: boolean
  onSelect: () => void
  activeRef: number | null
  onRefClick: (n: number) => void
}

export function ChatMessageItem({ msg, userName, selected, onSelect, activeRef, onRefClick }: ChatMessageProps) {
  if (msg.role === 'user') {
    return (
      <div style={{ display: 'flex', gap: 10, flexDirection: 'row-reverse', alignItems: 'flex-start' }}>
        <Avatar name={userName} size={30} fontSize={12} />
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginBottom: 4, alignItems: 'center' }}>
            <span style={{ fontSize: 10.5, color: '#94a3b8' }}>{msg.time}</span>
            <span style={{ fontSize: 12, fontWeight: 600, color: '#4f46e5' }}>您</span>
          </div>
          <div style={{
            maxWidth: 480,
            padding: '11px 15px',
            borderRadius: '14px 4px 14px 14px',
            background: 'linear-gradient(135deg, #4f46e5, #6d28d9)',
            color: '#fff',
            fontSize: 13.5,
            lineHeight: 1.72,
            boxShadow: '0 4px 14px rgba(79,70,229,.25)'
          }}>
            {msg.content}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
      <div style={{
        width: 30,
        height: 30,
        borderRadius: '50%',
        background: 'linear-gradient(135deg, #10b981, #059669)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 14,
        flexShrink: 0
      }}>
        🤖
      </div>
      <div style={{ flex: 1, maxWidth: 580 }}>
        <div style={{ display: 'flex', gap: 7, marginBottom: 4, alignItems: 'center' }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#1e2433' }}>助手</span>
          <span style={{ fontSize: 10.5, color: '#94a3b8' }}>{msg.time}</span>
          {msg.refs && msg.refs.length > 0 && (
            <span style={{ fontSize: 10, color: '#6366f1', background: '#eef2ff', padding: '1px 6px', borderRadius: 99, fontWeight: 500 }}>
              {msg.refs.length} 引用
            </span>
          )}
        </div>
        <div
          onClick={onSelect}
          style={{
            padding: '12px 15px',
            borderRadius: '4px 14px 14px 14px',
            background: selected ? '#faf5ff' : '#f8fafc',
            border: `1.5px solid ${selected ? '#c4b5fd' : '#e5e7eb'}`,
            cursor: 'pointer',
            transition: 'all .2s',
            boxShadow: selected ? '0 2px 12px rgba(139,92,246,.12)' : '0 1px 3px rgba(0,0,0,.04)'
          }}
        >
          <MsgContent content={msg.content} refs={msg.refs} activeRef={selected ? activeRef : null} onRefClick={onRefClick} />
        </div>
      </div>
    </div>
  )
}
