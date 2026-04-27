import { useState, useEffect } from 'react'
import { outlineApi } from '../../api/client'
import type { Document, OutlineResponse, OutlineSection } from '../../types'

interface OutlinePageProps {
  documents: Document[]
  pendingOutlineDocId: number | null
  onPendingConsumed: () => void
}

export function OutlinePage({ documents, pendingOutlineDocId, onPendingConsumed }: OutlinePageProps) {
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null)
  const [selectedSec, setSelectedSec] = useState<OutlineSection | null>(null)
  const [outline, setOutline] = useState<OutlineResponse | null>(null)
  const [loading, setLoading] = useState(false)

  const readyDocs = documents.filter(d => d.status === 'ready')

  // Handle pending doc selection from Documents page
  useEffect(() => {
    if (pendingOutlineDocId !== null) {
      const doc = documents.find(d => d.id === pendingOutlineDocId)
      if (doc && doc.status === 'ready') {
        setSelectedDoc(doc)
        onPendingConsumed()
      }
    }
  }, [pendingOutlineDocId, documents, onPendingConsumed])

  useEffect(() => {
    if (selectedDoc && selectedDoc.status === 'ready') {
      setLoading(true)
      setOutline(null)
      setSelectedSec(null)
      outlineApi.getOutline(selectedDoc.id)
        .then(setOutline)
        .catch(console.error)
        .finally(() => setLoading(false))
    } else {
      setOutline(null)
    }
  }, [selectedDoc])

  return (
    <div style={{ height: '100%', display: 'flex', overflow: 'hidden' }}>
      {/* Doc list */}
      <div style={{
        width: 200,
        borderRight: '1px solid #eaecf0',
        padding: '12px 10px',
        overflowY: 'auto',
        background: '#fafbfc',
        flexShrink: 0
      }}>
        <div style={{
          fontSize: 10.5,
          fontWeight: 600,
          color: '#94a3b8',
          letterSpacing: '0.07em',
          textTransform: 'uppercase',
          marginBottom: 10,
          padding: '0 4px'
        }}>
          文档列表
        </div>
        {readyDocs.length === 0 ? (
          <div style={{ fontSize: 12, color: '#94a3b8', padding: '8px 4px' }}>
            暂无已处理的文档
          </div>
        ) : (
          readyDocs.map((d) => (
            <div
              key={d.id}
              onClick={() => setSelectedDoc(d)}
              style={{
                padding: '9px 10px',
                borderRadius: 8,
                cursor: 'pointer',
                fontSize: 12.5,
                marginBottom: 3,
                color: selectedDoc?.id === d.id ? '#4f46e5' : '#64748b',
                background: selectedDoc?.id === d.id ? '#eef2ff' : 'transparent',
                fontWeight: selectedDoc?.id === d.id ? 500 : 400,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                transition: 'all .12s'
              }}
              onMouseEnter={(e) => { if (selectedDoc?.id !== d.id) e.currentTarget.style.background = '#f8fafc'; }}
              onMouseLeave={(e) => { if (selectedDoc?.id !== d.id) e.currentTarget.style.background = 'transparent'; }}
            >
              {d.name}
            </div>
          ))
        )}
      </div>

      {/* Outline tree */}
      <div style={{
        width: 220,
        borderRight: '1px solid #eaecf0',
        padding: '12px 10px',
        overflowY: 'auto',
        flexShrink: 0
      }}>
        <div style={{
          fontSize: 10.5,
          fontWeight: 600,
          color: '#94a3b8',
          letterSpacing: '0.07em',
          textTransform: 'uppercase',
          marginBottom: 10,
          padding: '0 4px'
        }}>
          目录结构
        </div>
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px 0', gap: 8 }}>
            <div style={{
              width: 20,
              height: 20,
              border: '2px solid #e5e7eb',
              borderTopColor: '#4f46e5',
              borderRadius: '50%',
              animation: 'spin .8s linear infinite'
            }} />
            <span style={{ fontSize: 11, color: '#94a3b8' }}>加载中…</span>
          </div>
        ) : outline ? (
          outline.sections.map((s) => (
            <div key={s.id}>
              <div
                onClick={() => setSelectedSec(s)}
                style={{
                  padding: '9px 10px',
                  borderRadius: 8,
                  cursor: 'pointer',
                  fontSize: 12.5,
                  fontWeight: 500,
                  color: selectedSec?.id === s.id ? '#4f46e5' : '#374151',
                  background: selectedSec?.id === s.id ? '#eef2ff' : 'transparent',
                  marginBottom: 2,
                  transition: 'all .12s'
                }}
                onMouseEnter={(e) => { if (selectedSec?.id !== s.id) e.currentTarget.style.background = '#f9fafb'; }}
                onMouseLeave={(e) => { if (selectedSec?.id !== s.id) e.currentTarget.style.background = 'transparent'; }}
              >
                {s.title}
              </div>
              {s.sub.map((sub) => (
                <div
                  key={sub}
                  style={{
                    padding: '7px 10px 7px 22px',
                    fontSize: 12,
                    color: '#9ca3af',
                    cursor: 'pointer',
                    borderRadius: 8,
                    transition: 'all .12s'
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = '#f9fafb'; e.currentTarget.style.color = '#374151'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#9ca3af'; }}
                >
                  {sub}
                </div>
              ))}
            </div>
          ))
        ) : (
          <div style={{ fontSize: 12, color: '#94a3b8', padding: '8px 4px' }}>
            选择文档查看大纲
          </div>
        )}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 28 }}>
        {selectedDoc && (
          <div style={{ fontSize: 12, color: '#94a3b8', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{
              background: '#eef2ff',
              color: '#4f46e5',
              padding: '2px 10px',
              borderRadius: 99,
              fontWeight: 500,
              fontSize: 11.5
            }}>
              📄 {selectedDoc.name}
            </span>
            {selectedSec && (
              <>
                <span>›</span>
                <span>{selectedSec.title}</span>
              </>
            )}
          </div>
        )}
        {selectedSec ? (
          <div>
            <div style={{
              fontFamily: "'Noto Serif SC', serif",
              fontSize: 20,
              fontWeight: 600,
              color: '#1e2433',
              marginBottom: 20,
              lineHeight: 1.4
            }}>
              {selectedSec.title}
            </div>
            <div style={{
              background: '#f5f3ff',
              border: '1px solid #ede9fe',
              borderLeft: '4px solid #6366f1',
              borderRadius: '0 8px 8px 0',
              padding: '14px 18px',
              marginBottom: 18
            }}>
              <div style={{ fontSize: 13, color: '#4c1d95', fontWeight: 500, marginBottom: 6 }}>💡 提示</div>
              <div style={{ fontSize: 12.5, color: '#5b21b6', lineHeight: 1.75 }}>
                章节详细内容已从 PDF 中提取并存储。在左侧「智能问答」中输入相关问题，助手将基于文档内容为您解答。
              </div>
            </div>
            {selectedSec.sub.length > 0 && (
              <div style={{ marginBottom: 18 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 10 }}>子章节</div>
                {selectedSec.sub.map((s, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                    <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#6366f1', marginTop: 6, flexShrink: 0 }} />
                    <span style={{ fontSize: 13, color: '#4b5563', lineHeight: 1.6 }}>{s}</span>
                  </div>
                ))}
              </div>
            )}
            <div style={{ background: '#f8fafc', border: '1px solid #eaecf0', borderRadius: 10, padding: '14px 18px' }}>
              <div style={{ fontSize: 12, color: '#64748b', lineHeight: 1.75 }}>
                文档分块数：{selectedDoc?.chunks_count || 0} · 知识图谱实体：从文档中提取的知识节点可在「知识图谱」页面查看
              </div>
            </div>
          </div>
        ) : (
          <div style={{
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#c4cdd6',
            gap: 10
          }}>
            <div style={{ fontSize: 40 }}>📋</div>
            <div style={{ fontSize: 14 }}>从左侧选择章节</div>
            <div style={{ fontSize: 12 }}>查看文档内容</div>
          </div>
        )}
      </div>
    </div>
  )
}
