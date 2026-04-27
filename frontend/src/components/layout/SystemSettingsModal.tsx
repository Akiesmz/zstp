import { useState, useEffect } from 'react'
import { systemApi, type SystemConfig } from '../../api/client'

interface SystemSettingsModalProps {
  onClose: () => void
}

export function SystemSettingsModal({ onClose }: SystemSettingsModalProps) {
  const [form, setForm] = useState<SystemConfig>({
    api_key: '',
    api_url: '',
    llm_model: '',
    chunk_size: 500,
    chunk_overlap: 50,
    embedding_model: 'bge-m3',
  })
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    systemApi.getConfig().then(cfg => setForm(cfg)).catch(() => {})
  }, [])

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      await systemApi.updateConfig(form)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch (e: any) {
      setError(e?.response?.data?.detail || '保存失败')
    } finally {
      setSaving(false)
    }
  }

  const field = (label: string, key: keyof SystemConfig, type = 'text', placeholder?: string) => (
    <div key={key} style={{ marginBottom: 16 }}>
      <label style={{
        display: 'block',
        fontSize: 11,
        fontWeight: 600,
        color: '#6b7280',
        marginBottom: 5,
        textTransform: 'uppercase',
        letterSpacing: '0.05em'
      }}>
        {label}
      </label>
      <input
        type={type}
        value={form[key]}
        placeholder={placeholder}
        onChange={e => setForm(p => ({
          ...p,
          [key]: type === 'number' ? Number(e.target.value) : e.target.value
        }))}
        style={{
          width: '100%',
          padding: '9px 12px',
          border: '1.5px solid #e5e7eb',
          borderRadius: 8,
          fontSize: 13,
          fontFamily: 'inherit',
          outline: 'none',
          boxSizing: 'border-box',
          background: '#fafafa',
          color: key === 'api_key' ? '#6b7280' : '#1e2433'
        }}
        onFocus={e => {
          e.target.style.borderColor = '#4f46e5'
          e.target.style.boxShadow = '0 0 0 3px rgba(79,70,229,.1)'
        }}
        onBlur={e => {
          e.target.style.borderColor = '#e5e7eb'
          e.target.style.boxShadow = 'none'
        }}
      />
    </div>
  )

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,.45)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        animation: 'fadeIn .2s'
      }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div style={{
        background: '#fff',
        borderRadius: 16,
        width: 440,
        maxWidth: '92vw',
        boxShadow: '0 24px 64px rgba(0,0,0,.15)',
        animation: 'slideUp .2s ease',
        maxHeight: '90vh',
        overflowY: 'auto'
      }}>
        <div style={{ padding: '22px 24px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <span style={{ fontFamily: "'Noto Serif SC', serif", fontSize: 17, fontWeight: 600 }}>系统设置</span>
            <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 2 }}>配置 LLM 与文档处理参数</div>
          </div>
          <button
            onClick={onClose}
            style={{
              width: 28,
              height: 28,
              borderRadius: '50%',
              border: '1.5px solid #e5e7eb',
              background: 'none',
              cursor: 'pointer',
              fontSize: 13,
              color: '#9ca3af',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ padding: '20px 24px' }}>
          <div style={{ marginBottom: 18 }}>
            <div style={{
              fontSize: 11,
              fontWeight: 700,
              color: '#4f46e5',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              marginBottom: 10
            }}>
              LLM 配置
            </div>
            {field('API Key（DashScope）', 'api_key', 'text', 'sk-xxxxxxxx')}
            {field('API URL', 'api_url', 'text', 'https://dashscope.aliyuncs.com/...')}
            {field('模型名称', 'llm_model', 'text', 'qwen3-32b')}
          </div>

          <div style={{ marginBottom: 18 }}>
            <div style={{
              fontSize: 11,
              fontWeight: 700,
              color: '#4f46e5',
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              marginBottom: 10
            }}>
              文档处理
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              {field('分块大小', 'chunk_size', 'number')}
              {field('分块重叠', 'chunk_overlap', 'number')}
            </div>
            {field('Embedding 模型', 'embedding_model', 'text', 'bge-m3')}
          </div>

          {error && (
            <div style={{ fontSize: 12.5, color: '#ef4444', marginBottom: 10 }}>{error}</div>
          )}
          {saved && (
            <div style={{ fontSize: 12.5, color: '#10b981', marginBottom: 10 }}>✓ 配置已保存</div>
          )}
        </div>

        <div style={{ padding: '0 24px 24px', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button
            onClick={onClose}
            style={{
              padding: '9px 20px',
              borderRadius: 8,
              fontSize: 13,
              fontFamily: 'inherit',
              cursor: 'pointer',
              background: '#f3f4f6',
              border: '1.5px solid #e5e7eb',
              color: '#374151'
            }}
          >
            取消
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            style={{
              padding: '9px 20px',
              borderRadius: 8,
              fontSize: 13,
              fontFamily: 'inherit',
              cursor: saving ? 'not-allowed' : 'pointer',
              background: saving ? '#a5a5a5' : '#4f46e5',
              border: 'none',
              color: '#fff',
              fontWeight: 500,
              opacity: saving ? 0.7 : 1
            }}
          >
            {saving ? '保存中…' : '保存配置'}
          </button>
        </div>
      </div>
    </div>
  )
}
