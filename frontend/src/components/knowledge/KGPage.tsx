import { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import * as d3 from 'd3'
import { knowledgeApi } from '../../api/client'
import { useAppStore } from '../../stores/appStore'
import type { KGResponse, KGNode, KGEdge } from '../../types'
import { TYPE_COLORS, REL_COLORS } from '../../types'

interface KGPageProps {
  graph: KGResponse | null
  onGraphChange: (kg: KGResponse | null) => void
}

type LayoutMode = 'force' | 'radial' | 'tree' | 'grid'
type SimNode = KGNode & d3.SimulationNodeDatum
type SimLink = { source: SimNode; target: SimNode; edge: KGEdge }

const FILTER_OPTIONS = ['all', '模型', '概念', '算法', 'NLP任务', '数据集', '工具', '论文', '指标', '人物', '机构']
const SVG_W = 800
const SVG_H = 600

export function KGPage({ graph, onGraphChange }: KGPageProps) {
  const [selected, setSelected] = useState<string | null>(null)
  const stableSetSelected = useCallback((id: string | null) => setSelected(id), [])
  const [viewMode, setViewMode] = useState<LayoutMode>('force')
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState<KGNode[]>([])
  const [selectedDocId, setSelectedDocId] = useState<number | null>(null)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set())

  const svgRef = useRef<SVGSVGElement>(null)
  const simulationRef = useRef<d3.Simulation<SimNode, SimLink> | null>(null)
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null)
  const transformRef = useRef({ x: 0, y: 0, k: 1 })
  const draggedNodeRef = useRef<string | null>(null)
  const documents = useAppStore(s => s.documents)
  const readyDocs = documents.filter(d => d.status === 'ready')

  // ── Stable zoom setup: runs once on mount, zoom persists ──
  useEffect(() => {
    if (!svgRef.current) return
    const svgEl = svgRef.current

    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.2, 5])
      .on('zoom', (event) => {
        if (draggedNodeRef.current) return
        const { x, y, k } = event.transform
        transformRef.current = { x, y, k }
        d3.select(svgEl).select<SVGGElement>('.graph-root')
          .attr('transform', event.transform.toString())
      })

    zoomRef.current = zoom
    d3.select(svgEl).call(zoom)
  }, [])

  const applyZoom = useCallback((factor: number, reset?: boolean) => {
    if (!svgRef.current || !zoomRef.current) return
    if (reset) {
      transformRef.current = { x: 0, y: 0, k: 1 }
      d3.select(svgRef.current).call(zoomRef.current.transform, d3.zoomIdentity)
    } else {
      const { x, y, k } = transformRef.current
      const newK = Math.max(0.2, Math.min(5, k * factor))
      transformRef.current = { x, y, k: newK }
      d3.select(svgRef.current).call(
        zoomRef.current.transform,
        d3.zoomIdentity.translate(x, y).scale(newK)
      )
    }
  }, [])

  // Load graph on doc filter change
  useEffect(() => {
    if (selectedDocId !== null) {
      knowledgeApi.getDocGraph(selectedDocId).then(onGraphChange).catch(console.error)
    } else {
      knowledgeApi.getGraph().then(onGraphChange).catch(console.error)
    }
    setExpandedIds(new Set())
  }, [selectedDocId])

  // Clear expanded when search is cleared
  useEffect(() => {
    if (!search.trim()) setExpandedIds(new Set())
  }, [search])

  // Compute simNodes / simLinks
  const simNodes = useMemo<SimNode[]>(() => {
    if (!graph) return []

    if (search.trim()) {
      const q = search.toLowerCase()
      const matched = graph.nodes.filter(n =>
        n.label.toLowerCase().includes(q) ||
        n.aliases.some(a => a.toLowerCase().includes(q))
      )
      const matchedIds = new Set(matched.map(n => n.id))
      const extra = graph.nodes.filter(n => expandedIds.has(n.id) && !matchedIds.has(n.id))
      return [...matched, ...extra].map(n => ({
        ...n,
        x: SVG_W / 2 + (Math.random() - 0.5) * 200,
        y: SVG_H / 2 + (Math.random() - 0.5) * 150
      }))
    }

    let nodes = filter === 'all' ? graph.nodes : graph.nodes.filter(n => n.type === filter)
    if (expandedIds.size > 0) {
      const existing = new Set(nodes.map(n => n.id))
      const extra = graph.nodes.filter(n => expandedIds.has(n.id) && !existing.has(n.id))
      nodes = [...nodes, ...extra]
    }
    return nodes.map(n => ({
      ...n,
      x: SVG_W / 2 + (Math.random() - 0.5) * 300,
      y: SVG_H / 2 + (Math.random() - 0.5) * 200
    }))
  }, [graph, filter, search, expandedIds])

  const simLinks = useMemo<SimLink[]>(() => {
    if (!graph) return []
    const nodeIds = new Set(simNodes.map(n => n.id))
    return graph.edges
      .filter(e => nodeIds.has(e.source) && nodeIds.has(e.target))
      .map(e => ({
        source: simNodes.find(n => n.id === e.source)!,
        target: simNodes.find(n => n.id === e.target)!,
        edge: e
      }))
  }, [graph, simNodes])

  const expandNeighbors = useCallback((nodeId: string) => {
    if (!graph) return
    const neighborIds = new Set<string>()
    graph.edges.forEach(e => {
      if (e.source === nodeId) neighborIds.add(e.target)
      if (e.target === nodeId) neighborIds.add(e.source)
    })
    setExpandedIds(prev => {
      const next = new Set(prev)
      neighborIds.forEach(id => next.add(id))
      return next
    })
  }, [graph])

  // ── D3 graph rendering ──
  useEffect(() => {
    if (!svgRef.current || simNodes.length === 0) return

    const svgEl = svgRef.current
    const svg = d3.select(svgEl)
    svg.selectAll('*').remove()

    const { x: tx, y: ty, k: tk } = transformRef.current
    const g = svg.append('g').attr('class', 'graph-root')
      .attr('transform', `translate(${tx},${ty}) scale(${tk})`)

    const defs = svg.append('defs')
    defs.append('marker')
      .attr('id', 'kg-arrow')
      .attr('markerWidth', 7).attr('markerHeight', 5)
      .attr('refX', 7).attr('refY', 2.5).attr('orient', 'auto')
      .append('polygon').attr('points', '0 0,7 2.5,0 5').attr('fill', '#cbd5e1')

    // Tooltip
    const tooltip = d3.select('body').append('div')
      .attr('class', 'kg-tooltip')
      .style('position', 'fixed').style('background', '#1e293b').style('color', '#fff')
      .style('padding', '8px 12px').style('border-radius', '8px').style('font-size', '12px')
      .style('pointer-events', 'none').style('opacity', 0).style('z-index', 9999)
      .style('box-shadow', '0 4px 12px rgba(0,0,0,.3)').style('max-width', '200px')

    let stopSim: (() => void) | null = null

    if (viewMode === 'force' && simLinks.length > 0) {
      const sim = d3.forceSimulation<SimNode>(simNodes)
        .force('link', d3.forceLink<SimNode, SimLink>(simLinks).id(d => d.id).distance(120).strength(0.5))
        .force('charge', d3.forceManyBody().strength(-300))
        .force('center', d3.forceCenter(SVG_W / 2, SVG_H / 2))
        .force('collision', d3.forceCollide<SimNode>().radius(d => getNodeRadius(d) + 10))
      simulationRef.current = sim

      const link = g.append('g').attr('class', 'links').selectAll<SVGLineElement, SimLink>('line').data(simLinks).enter().append('line')
        .attr('stroke', '#e2e8f0').attr('stroke-width', 1.5).attr('marker-end', 'url(#kg-arrow)')
      const linkLabel = g.append('g').attr('class', 'link-labels').selectAll<SVGTextElement, SimLink>('text').data(simLinks).enter().append('text')
        .attr('font-size', 9).attr('fill', '#94a3b8').attr('text-anchor', 'middle').text(d => d.edge.label)

      const node = g.append('g').attr('class', 'nodes').selectAll<SVGGElement, SimNode>('g').data(simNodes).enter().append('g')
        .style('cursor', 'pointer')
        .call(d3.drag<SVGGElement, SimNode>()
          .on('start', (event, d) => { draggedNodeRef.current = d.id; if (!event.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y })
          .on('drag', (event, d) => { d.fx = event.x; d.fy = event.y })
          .on('end', (event, d) => { draggedNodeRef.current = null; if (!event.active) sim.alphaTarget(0); d.fx = null; d.fy = null })
        )

      renderNodeCircles(node)
      renderNodeLabels(node)
      attachNodeInteractionHandlers(node, stableSetSelected, expandNeighbors, tooltip)

      sim.on('tick', () => {
        link
          .attr('x1', d => d.source.x!).attr('y1', d => d.source.y!)
          .attr('x2', d => d.target.x!).attr('y2', d => d.target.y!)
        linkLabel
          .attr('x', d => (d.source.x! + d.target.x!) / 2)
          .attr('y', d => (d.source.y! + d.target.y!) / 2 - 5)
        node.attr('transform', d => `translate(${d.x},${d.y})`)
      })

      stopSim = () => sim.stop()
    } else {
      // Static layouts
      const layout = getStaticLayout(simNodes, viewMode)
      g.append('g').attr('class', 'links').selectAll<SVGLineElement, SimLink>('line').data(simLinks).enter().append('line')
        .attr('x1', d => layout[d.source.id]?.[0] ?? 0).attr('y1', d => layout[d.source.id]?.[1] ?? 0)
        .attr('x2', d => layout[d.target.id]?.[0] ?? 0).attr('y2', d => layout[d.target.id]?.[1] ?? 0)
        .attr('stroke', '#e2e8f0').attr('stroke-width', 1.5).attr('marker-end', 'url(#kg-arrow)')

      g.append('g').attr('class', 'link-labels').selectAll<SVGTextElement, SimLink>('text').data(simLinks).enter().append('text')
        .attr('x', d => { const sx = layout[d.source.id]?.[0] ?? 0; const tx = layout[d.target.id]?.[0] ?? 0; return (sx + tx) / 2 })
        .attr('y', d => { const sy = layout[d.source.id]?.[1] ?? 0; const ty = layout[d.target.id]?.[1] ?? 0; return (sy + ty) / 2 - 5 })
        .attr('font-size', 9).attr('fill', '#94a3b8').attr('text-anchor', 'middle').text(d => d.edge.label)

      const node = g.append('g').attr('class', 'nodes').selectAll<SVGGElement, SimNode>('g').data(simNodes).enter().append('g')
        .attr('transform', d => `translate(${layout[d.id]?.[0] ?? 0},${layout[d.id]?.[1] ?? 0})`)
        .style('cursor', 'pointer')

      renderNodeCircles(node)
      renderNodeLabels(node)
      attachNodeInteractionHandlers(node, stableSetSelected, expandNeighbors, tooltip)
    }

    return () => {
      stopSim?.()
      tooltip.remove()
    }
  }, [simNodes, simLinks, viewMode, expandNeighbors])

  // Update search results
  useEffect(() => {
    if (!graph || !search.trim()) {
      setSearchResults([])
      return
    }
    const q = search.toLowerCase()
    const results = graph.nodes.filter(n =>
      n.label.toLowerCase().includes(q) || n.aliases.some(a => a.toLowerCase().includes(q))
    )
    setSearchResults(results)
  }, [search, graph])

  const selectedNode = useMemo(() => graph?.nodes.find(n => n.id === selected) ?? null, [selected, graph])
  const connectedEdges = useMemo(() => graph?.edges.filter(e => e.source === selected || e.target === selected) ?? [], [selected, graph])
  const getOtherNode = (edge: KGEdge, curId: string) => graph?.nodes.find(n => n.id === (edge.source === curId ? edge.target : edge.source))

  return (
    <div style={{ height: '100%', display: 'flex', overflow: 'hidden' }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Toolbar */}
        <div style={{
          padding: '10px 16px', borderBottom: '1px solid #f1f5f9',
          display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', flexShrink: 0, background: '#fff'
        }}>
          {/* Search */}
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" width="14" height="14">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                value={search} onChange={e => setSearch(e.target.value)} placeholder="搜索节点…"
                style={{ padding: '4px 8px', border: '1px solid #e5e7eb', borderRadius: 6, fontSize: 12, outline: 'none', width: 140, fontFamily: 'inherit' }}
                onFocus={e => e.target.style.borderColor = '#4f46e5'}
                onBlur={e => e.target.style.borderColor = '#e5e7eb'}
              />
              {search && (
                <button onClick={() => setSearch('')} style={{ border: 'none', background: 'none', cursor: 'pointer', fontSize: 12, color: '#94a3b8', padding: '0 2px' }}>✕</button>
              )}
            </div>
            {search.trim() && searchResults.length > 0 && (
              <div style={{
                position: 'absolute', top: '100%', left: 0, right: 0, background: '#fff',
                border: '1px solid #e5e7eb', borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,.12)',
                zIndex: 100, maxHeight: 200, overflowY: 'auto', marginTop: 4
              }}>
                {searchResults.slice(0, 10).map(n => (
                  <div key={n.id} onClick={() => { setSelected(n.id) }} style={{
                    padding: '8px 12px', cursor: 'pointer', fontSize: 12, display: 'flex', alignItems: 'center', gap: 8
                  }} onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'} onMouseLeave={e => e.currentTarget.style.background = 'none'}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: TYPE_COLORS[n.type] || TYPE_COLORS.default, flexShrink: 0 }} />
                    <span style={{ flex: 1 }}>{n.label}</span>
                    <span style={{ fontSize: 10, color: '#94a3b8' }}>{n.type}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          {search.trim() && (
            <div style={{ fontSize: 10, color: '#94a3b8', flexShrink: 0 }}>
              {simNodes.length} 个结果 · 双击节点展开关联
            </div>
          )}

          <div style={{ width: 1, height: 20, background: '#e5e7eb', flexShrink: 0 }} />

          {/* Document */}
          <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', flexShrink: 0 }}>文档</span>
          <select
            value={selectedDocId ?? ''} onChange={e => setSelectedDocId(e.target.value ? Number(e.target.value) : null)}
            style={{ padding: '4px 8px', border: '1px solid #e5e7eb', borderRadius: 7, fontSize: 11.5, color: '#64748b', background: '#fff', outline: 'none', cursor: 'pointer', fontFamily: 'inherit', maxWidth: 140, flexShrink: 0 }}
          >
            <option value="">全部文档</option>
            {readyDocs.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>

          <div style={{ width: 1, height: 20, background: '#e5e7eb', flexShrink: 0 }} />

          {/* Layout */}
          <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', flexShrink: 0 }}>布局</span>
          {([
            { k: 'force' as LayoutMode, l: '力导向' },
            { k: 'radial' as LayoutMode, l: '辐射' },
            { k: 'tree' as LayoutMode, l: '层级' },
            { k: 'grid' as LayoutMode, l: '网格' },
          ] as const).map(m => (
            <button key={m.k} onClick={() => setViewMode(m.k)} style={{
              padding: '4px 11px', borderRadius: 7, border: 'none', cursor: 'pointer', fontSize: 11.5, fontWeight: 500,
              background: viewMode === m.k ? '#4f46e5' : '#f1f5f9', color: viewMode === m.k ? '#fff' : '#64748b',
              transition: 'all .15s', fontFamily: 'inherit', flexShrink: 0
            }}>{m.l}</button>
          ))}

          <div style={{ width: 1, height: 20, background: '#e5e7eb', margin: '0 4px', flexShrink: 0 }} />

          {/* Filter */}
          <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', flexShrink: 0 }}>筛选</span>
          {FILTER_OPTIONS.map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{
              padding: '4px 11px', borderRadius: 7, border: 'none', cursor: 'pointer', fontSize: 11.5, fontWeight: 500,
              background: filter === f ? (f === 'all' ? '#0f172a' : TYPE_COLORS[f] || '#4f46e5') : '#f1f5f9',
              color: filter === f ? '#fff' : '#64748b', transition: 'all .15s', fontFamily: 'inherit', flexShrink: 0
            }}>{f === 'all' ? '全部' : f}</button>
          ))}

          <div style={{ marginLeft: 'auto', fontSize: 11.5, color: '#94a3b8', flexShrink: 0 }}>
            {simNodes.length} 实体 · {simLinks.length} 关系
          </div>
        </div>

        {/* SVG area */}
        <div style={{ flex: 1, overflow: 'hidden', position: 'relative', background: '#fafbfc' }}>
          <svg ref={svgRef} width="100%" height="100%" style={{ display: 'block' }} />

          {/* Legend */}
          <div style={{
            position: 'absolute', bottom: 12, left: 12, background: 'rgba(255,255,255,.92)',
            border: '1px solid #e5e7eb', borderRadius: 10, padding: '10px 14px', backdropFilter: 'blur(4px)'
          }}>
            <div style={{ fontSize: 10.5, fontWeight: 600, color: '#64748b', marginBottom: 7, letterSpacing: '0.04em', textTransform: 'uppercase' }}>实体类型</div>
            {Object.entries(TYPE_COLORS).filter(([k]) => k !== 'default').map(([t, c]) => (
              <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
                <div style={{ width: 9, height: 9, borderRadius: '50%', background: c }} />
                <span style={{ fontSize: 11, color: '#374151' }}>{t}</span>
              </div>
            ))}
          </div>

          {/* Zoom controls */}
          <div style={{ position: 'absolute', bottom: 12, right: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {[
              { label: '+', action: () => applyZoom(1.2) },
              { label: '−', action: () => applyZoom(0.83) },
              { label: '⊙', action: () => applyZoom(1, true) }
            ].map((btn, i) => (
              <button key={i} onClick={btn.action} style={{
                width: 28, height: 28, borderRadius: 7, border: '1px solid #e5e7eb',
                background: '#fff', cursor: 'pointer', fontSize: 14, color: '#64748b',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 1px 3px rgba(0,0,0,.08)'
              }}>{btn.label}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Detail panel */}
      <div style={{ width: 240, borderLeft: '1px solid #eaecf0', background: '#fafbfc', display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        <div style={{ padding: '14px 16px', borderBottom: '1px solid #eaecf0', background: '#fff' }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#1e2433' }}>实体详情</div>
        </div>
        {selectedNode ? (
          <div style={{ padding: 14, overflowY: 'auto', flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <div style={{
                width: 44, height: 44, borderRadius: 12,
                background: TYPE_COLORS[selectedNode.type] || TYPE_COLORS.default,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 12, fontWeight: 700, color: '#fff'
              }}>{selectedNode.label.slice(0, 2)}</div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#1e2433' }}>{selectedNode.label}</div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>{selectedNode.type}</div>
              </div>
            </div>
            {selectedNode.aliases?.length > 0 && (
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 10, fontWeight: 600, color: '#94a3b8', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 4 }}>别名</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {selectedNode.aliases.map((alias, i) => (
                    <span key={i} style={{ fontSize: 11, background: '#f1f5f9', color: '#64748b', padding: '2px 8px', borderRadius: 99 }}>{alias}</span>
                  ))}
                </div>
              </div>
            )}
            {selectedNode.description && (
              <div style={{ fontSize: 12.5, color: '#64748b', lineHeight: 1.7, marginBottom: 14 }}>{selectedNode.description}</div>
            )}
            <div style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: 8 }}>
              关联关系 ({connectedEdges.length})
            </div>
            {connectedEdges.map((e, i) => {
              const other = getOtherNode(e, selected!)
              const isOut = e.source === selected
              return (
                <div key={i} onClick={() => other && setSelected(other.id)} style={{
                  display: 'flex', alignItems: 'center', gap: 7, padding: '7px 10px',
                  borderRadius: 8, background: '#fff', border: '1px solid #e5e7eb',
                  marginBottom: 6, fontSize: 12, cursor: 'pointer'
                }}>
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: TYPE_COLORS[other?.type || 'default'] || TYPE_COLORS.default, flexShrink: 0 }} />
                  <span style={{ color: '#1e2433', fontWeight: 500, flex: 1 }}>{other?.label}</span>
                  <span style={{ background: (REL_COLORS[e.label] || REL_COLORS.default) + '18', color: REL_COLORS[e.label] || REL_COLORS.default, padding: '1px 7px', borderRadius: 99, fontSize: 10.5, fontWeight: 600, flexShrink: 0 }}>
                    {isOut ? '→' : '←'}{e.label}
                  </span>
                </div>
              )
            })}
          </div>
        ) : (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#cbd5e1', gap: 8, padding: 20, textAlign: 'center' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="32" height="32">
              <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span style={{ fontSize: 12 }}>点击图谱中的节点</span>
            <span style={{ fontSize: 11 }}>查看实体详情</span>
          </div>
        )}
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────
function attachNodeInteractionHandlers(
  node: d3.Selection<SVGGElement, SimNode, SVGGElement, unknown>,
  setSelected: (id: string | null) => void,
  expandNeighbors: (id: string) => void,
  tooltip: d3.Selection<HTMLDivElement, unknown, HTMLElement, unknown>
) {
  node
    .on('mouseenter', function(_, d) {
      d3.select(this).select('circle')
        .attr('fill-opacity', 1).attr('stroke', '#fff').attr('stroke-width', 3)
      tooltip.style('opacity', 1)
        .html(`<strong>${d.label}</strong><br/><span style="color:#94a3b8;font-size:10px">${d.type}</span>${d.description ? `<br/>${d.description}` : ''}`)
    })
    .on('mousemove', (event) => {
      tooltip.style('left', (event.clientX + 12) + 'px').style('top', (event.clientY - 10) + 'px')
    })
    .on('mouseleave', function(_, d) {
      d3.select(this).select('circle')
        .attr('fill-opacity', 0.85)
        .attr('stroke', TYPE_COLORS[d.type] || TYPE_COLORS.default)
        .attr('stroke-width', 1.5)
      tooltip.style('opacity', 0)
    })
    .on('click', (_, d) => {
      setSelected(d.id)
    })
    .on('dblclick', (event, d) => {
      event.stopPropagation()
      expandNeighbors(d.id)
    })
}

function renderNodeCircles(node: d3.Selection<SVGGElement, SimNode, SVGGElement, unknown>) {
  node.append('circle')
    .attr('r', d => getNodeRadius(d))
    .attr('fill', d => TYPE_COLORS[d.type] || TYPE_COLORS.default)
    .attr('fill-opacity', 0.85)
    .attr('stroke', d => TYPE_COLORS[d.type] || TYPE_COLORS.default)
    .attr('stroke-width', 1.5)
}

function renderNodeLabels(node: d3.Selection<SVGGElement, SimNode, SVGGElement, unknown>) {
  node.append('text')
    .attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
    .attr('font-size', 9).attr('fill', '#fff').attr('font-weight', 700).attr('pointer-events', 'none')
    .text(d => d.label.length > 6 ? d.label.slice(0, 5) + '…' : d.label)
}

function getNodeRadius(node: KGNode) {
  const imp = (node as any).imp || 'medium'
  return imp === 'high' ? 30 : imp === 'medium' ? 23 : 18
}

function getStaticLayout(nodes: SimNode[], mode: LayoutMode): Record<string, [number, number]> {
  const layout: Record<string, [number, number]> = {}
  const cx = SVG_W / 2, cy = SVG_H / 2
  if (mode === 'radial') {
    nodes.forEach((n, i) => {
      if (i === 0) layout[n.id] = [cx, cy]
      else {
        const r = i < 4 ? 100 : 180
        const a = ((i - 1) / Math.max(nodes.length - 1, 1)) * Math.PI * 2 - Math.PI / 2
        layout[n.id] = [cx + r * Math.cos(a), cy + r * Math.sin(a)]
      }
    })
  } else if (mode === 'tree') {
    nodes.forEach((n, i) => {
      const c = i % 5, row = Math.floor(i / 5)
      layout[n.id] = [55 + c * 145, 60 + row * 130]
    })
  } else if (mode === 'grid') {
    nodes.forEach((n, i) => {
      const c = i % 5, row = Math.floor(i / 5)
      layout[n.id] = [60 + c * 140, 70 + row * 120]
    })
  } else {
    nodes.forEach(n => {
      layout[n.id] = [cx + (Math.random() - 0.5) * 400, cy + (Math.random() - 0.5) * 300]
    })
  }
  return layout
}
