import { useState, useEffect, useMemo, useRef } from 'react'
import * as d3 from 'd3'
import { knowledgeApi } from '../../api/client'
import type { KGResponse, KGNode, KGEdge } from '../../types'
import { TYPE_COLORS, REL_COLORS } from '../../types'

interface KGPageProps {
  graph: KGResponse | null
  onGraphChange: (kg: KGResponse | null) => void
}

type LayoutMode = 'force' | 'radial' | 'tree' | 'grid'
type SimNode = KGNode & d3.SimulationNodeDatum
type SimLink = { source: SimNode; target: SimNode; edge: KGEdge }

const FILTER_OPTIONS = ['all', 'Model', 'Concept', 'Algorithm', 'Task', 'Dataset']
const SVG_W = 800
const SVG_H = 600

export function KGPage({ graph, onGraphChange }: KGPageProps) {
  const [, setHov] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<LayoutMode>('force')
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [searchResults, setSearchResults] = useState<KGNode[]>([])

  const svgRef = useRef<SVGSVGElement>(null)
  const simulationRef = useRef<d3.Simulation<SimNode, SimLink> | null>(null)
  const transformRef = useRef({ x: 0, y: 0, k: 1 })
  const draggedNodeRef = useRef<string | null>(null)

  // Load graph
  useEffect(() => {
    knowledgeApi.getGraph().then(onGraphChange).catch(console.error)
  }, [])

  // Build simulation nodes/links
  const simNodes = useMemo<SimNode[]>(() => {
    if (!graph) return []
    let nodes = graph.nodes
    if (filter !== 'all') nodes = nodes.filter(n => n.type === filter)
    if (search.trim()) {
      const q = search.toLowerCase()
      nodes = nodes.filter(n =>
        n.label.toLowerCase().includes(q) ||
        n.aliases.some(a => a.toLowerCase().includes(q))
      )
    }
    return nodes.map(n => ({ ...n, x: SVG_W / 2 + (Math.random() - 0.5) * 300, y: SVG_H / 2 + (Math.random() - 0.5) * 200 }))
  }, [graph, filter, search])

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

  // Run D3 force simulation
  useEffect(() => {
    if (!svgRef.current || simNodes.length === 0) return

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    const { x: tx, y: ty, k } = transformRef.current

    // Root group with zoom transform
    const g = svg.append('g').attr('class', 'graph-root')
      .attr('transform', `translate(${tx},${ty}) scale(${k})`)

    // Arrow markers
    const defs = svg.append('defs')
    defs.append('marker')
      .attr('id', 'kg-arrow')
      .attr('markerWidth', 7).attr('markerHeight', 5)
      .attr('refX', 7).attr('refY', 2.5).attr('orient', 'auto')
      .append('polygon').attr('points', '0 0,7 2.5,0 5').attr('fill', '#cbd5e1')

    if (viewMode === 'force' && simLinks.length > 0) {
      // Force simulation
      const sim = d3.forceSimulation<SimNode>(simNodes)
        .force('link', d3.forceLink<SimNode, SimLink>(simLinks).id(d => d.id).distance(120).strength(0.5))
        .force('charge', d3.forceManyBody().strength(-300))
        .force('center', d3.forceCenter(SVG_W / 2, SVG_H / 2))
        .force('collision', d3.forceCollide<SimNode>().radius(d => getNodeRadius(d) + 10))

      simulationRef.current = sim

      // Links
      const link = g.append('g').attr('class', 'links')
        .selectAll('line')
        .data(simLinks)
        .enter().append('line')
        .attr('stroke', '#e2e8f0')
        .attr('stroke-width', 1.5)
        .attr('marker-end', 'url(#kg-arrow)')

      // Link labels
      const linkLabel = g.append('g').attr('class', 'link-labels')
        .selectAll('text')
        .data(simLinks)
        .enter().append('text')
        .attr('font-size', 9)
        .attr('fill', '#94a3b8')
        .attr('text-anchor', 'middle')
        .text(d => d.edge.label)

      // Nodes
      const node = g.append('g').attr('class', 'nodes')
        .selectAll('g')
        .data(simNodes)
        .enter().append('g')
        .attr('class', 'node')
        .style('cursor', 'pointer')
        .call(d3.drag<SVGGElement, SimNode>()
          .on('start', (event, d) => {
            draggedNodeRef.current = d.id
            if (!event.active) sim.alphaTarget(0.3).restart()
            d.fx = d.x; d.fy = d.y
          })
          .on('drag', (event, d) => {
            d.fx = event.x; d.fy = event.y
          })
          .on('end', (event, d) => {
            draggedNodeRef.current = null
            if (!event.active) sim.alphaTarget(0)
            d.fx = null; d.fy = null
          })
        )

      node.append('circle')
        .attr('r', d => getNodeRadius(d))
        .attr('fill', d => TYPE_COLORS[d.type] || TYPE_COLORS.default)
        .attr('fill-opacity', 0.85)
        .attr('stroke', d => TYPE_COLORS[d.type] || TYPE_COLORS.default)
        .attr('stroke-width', 1.5)

      node.append('text')
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', 'middle')
        .attr('font-size', 9)
        .attr('fill', '#fff')
        .attr('font-weight', 700)
        .attr('pointer-events', 'none')
        .text(d => d.label.length > 6 ? d.label.slice(0, 5) + '…' : d.label)

      // Hover & click
      node
        .on('mouseenter', function(_, d) {
          setHov(d.id)
          d3.select(this).select('circle')
            .attr('fill-opacity', 1)
            .attr('stroke', '#fff')
            .attr('stroke-width', 3)
        })
        .on('mouseleave', function(_, d) {
          setHov(null)
          d3.select(this).select('circle')
            .attr('fill-opacity', 0.85)
            .attr('stroke', TYPE_COLORS[d.type] || TYPE_COLORS.default)
            .attr('stroke-width', 1.5)
        })
        .on('click', (_, d) => {
          setSelected(s => s === d.id ? null : d.id)
        })

      // Tooltip
      const tooltip = d3.select('body').append('div')
        .attr('class', 'kg-tooltip')
        .style('position', 'fixed')
        .style('background', '#1e293b')
        .style('color', '#fff')
        .style('padding', '8px 12px')
        .style('border-radius', '8px')
        .style('font-size', '12px')
        .style('pointer-events', 'none')
        .style('opacity', 0)
        .style('z-index', 9999)
        .style('box-shadow', '0 4px 12px rgba(0,0,0,.3)')
        .style('max-width', '200px')

      node.on('mouseenter.tooltip', (_, d) => {
        tooltip
          .style('opacity', 1)
          .html(`<strong>${d.label}</strong><br/><span style="color:#94a3b8;font-size:10px">${d.type}</span>${d.description ? `<br/>${d.description}` : ''}`)
      })
      .on('mousemove.tooltip', (event) => {
        tooltip.style('left', (event.clientX + 12) + 'px').style('top', (event.clientY - 10) + 'px')
      })
      .on('mouseleave.tooltip', () => {
        tooltip.style('opacity', 0)
      })

      sim.on('tick', () => {
        link
          .attr('x1', d => (d.source as SimNode).x!)
          .attr('y1', d => (d.source as SimNode).y!)
          .attr('x2', d => (d.target as SimNode).x!)
          .attr('y2', d => (d.target as SimNode).y!)

        linkLabel
          .attr('x', d => ((d.source as SimNode).x! + (d.target as SimNode).x!) / 2)
          .attr('y', d => ((d.source as SimNode).y! + (d.target as SimNode).y!) / 2 - 5)

        node.attr('transform', d => `translate(${d.x},${d.y})`)
      })

      return () => {
        sim.stop()
        tooltip.remove()
      }
    } else {
      // Static layouts
      const layout = getStaticLayout(simNodes, viewMode)
      g.append('g').attr('class', 'links')
        .selectAll('line')
        .data(simLinks)
        .enter().append('line')
        .attr('x1', d => layout[d.source.id]?.[0] ?? 0)
        .attr('y1', d => layout[d.source.id]?.[1] ?? 0)
        .attr('x2', d => layout[d.target.id]?.[0] ?? 0)
        .attr('y2', d => layout[d.target.id]?.[1] ?? 0)
        .attr('stroke', '#e2e8f0')
        .attr('stroke-width', 1.5)
        .attr('marker-end', 'url(#kg-arrow)')

      g.append('g').attr('class', 'link-labels')
        .selectAll('text')
        .data(simLinks)
        .enter().append('text')
        .attr('x', d => { const sx = layout[d.source.id]?.[0] ?? 0; const tx = layout[d.target.id]?.[0] ?? 0; return (sx + tx) / 2 })
        .attr('y', d => { const sy = layout[d.source.id]?.[1] ?? 0; const ty = layout[d.target.id]?.[1] ?? 0; return (sy + ty) / 2 - 5 })
        .attr('font-size', 9)
        .attr('fill', '#94a3b8')
        .attr('text-anchor', 'middle')
        .text(d => d.edge.label)

      const node = g.append('g').attr('class', 'nodes')
        .selectAll('g')
        .data(simNodes)
        .enter().append('g')
        .attr('transform', d => `translate(${layout[d.id]?.[0] ?? 0},${layout[d.id]?.[1] ?? 0})`)
        .style('cursor', 'pointer')

      node.append('circle')
        .attr('r', d => getNodeRadius(d))
        .attr('fill', d => TYPE_COLORS[d.type] || TYPE_COLORS.default)
        .attr('fill-opacity', 0.85)
        .attr('stroke', d => TYPE_COLORS[d.type] || TYPE_COLORS.default)
        .attr('stroke-width', 1.5)
        .on('mouseenter', function(_, d) {
          setHov(d.id)
          d3.select(this).attr('fill-opacity', 1).attr('stroke', '#fff').attr('stroke-width', 3)
        })
        .on('mouseleave', function(_, d) {
          setHov(null)
          d3.select(this).attr('fill-opacity', 0.85).attr('stroke', TYPE_COLORS[d.type] || TYPE_COLORS.default).attr('stroke-width', 1.5)
        })
        .on('click', (_, d) => setSelected(s => s === d.id ? null : d.id))

      node.append('text')
        .attr('text-anchor', 'middle')
        .attr('dominant-baseline', 'middle')
        .attr('font-size', 9)
        .attr('fill', '#fff')
        .attr('font-weight', 700)
        .attr('pointer-events', 'none')
        .text(d => d.label.length > 6 ? d.label.slice(0, 5) + '…' : d.label)
    }

    // Zoom & pan
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 3])
      .on('zoom', (event) => {
        if (draggedNodeRef.current) return
        transformRef.current = { x: event.transform.x, y: event.transform.y, k: event.transform.k }
        g.attr('transform', event.transform.toString())
      })

    svg.call(zoom)

    // Cleanup
    return () => {
      simulationRef.current?.stop()
      d3.selectAll('.kg-tooltip').remove()
    }
  }, [simNodes, simLinks, viewMode])

  // Search
  useEffect(() => {
    if (!graph || !search.trim()) {
      setSearchResults([])
      return
    }
    const q = search.toLowerCase()
    const results = graph.nodes.filter(n =>
      n.label.toLowerCase().includes(q) ||
      n.aliases.some(a => a.toLowerCase().includes(q))
    )
    setSearchResults(results)
  }, [search, graph])

  const selectedNode = useMemo(() => {
    if (!selected || !graph) return null
    return graph.nodes.find(n => n.id === selected)
  }, [selected, graph])

  const connectedEdges = useMemo(() => {
    if (!selected || !graph) return []
    return graph.edges.filter(e => e.source === selected || e.target === selected)
  }, [selected, graph])

  const getOtherNode = (edge: KGEdge, currentId: string) => {
    return graph?.nodes.find(n => n.id === (edge.source === currentId ? edge.target : edge.source))
  }

  return (
    <div style={{ height: '100%', display: 'flex', overflow: 'hidden' }}>
      {/* Graph */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Toolbar */}
        <div style={{
          padding: '10px 16px',
          borderBottom: '1px solid #f1f5f9',
          display: 'flex',
          gap: 8,
          alignItems: 'center',
          flexWrap: 'wrap',
          flexShrink: 0,
          background: '#fff'
        }}>
          {/* Search */}
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" width="14" height="14">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="搜索节点…"
                style={{
                  padding: '4px 8px',
                  border: '1px solid #e5e7eb',
                  borderRadius: 6,
                  fontSize: 12,
                  outline: 'none',
                  width: 140,
                  fontFamily: 'inherit'
                }}
                onFocus={e => e.target.style.borderColor = '#4f46e5'}
                onBlur={e => e.target.style.borderColor = '#e5e7eb'}
              />
              {search && (
                <button onClick={() => setSearch('')} style={{
                  border: 'none', background: 'none', cursor: 'pointer', fontSize: 12, color: '#94a3b8', padding: '0 2px'
                }}>✕</button>
              )}
            </div>
            {searchResults.length > 0 && (
              <div style={{
                position: 'absolute', top: '100%', left: 0, right: 0, background: '#fff',
                border: '1px solid #e5e7eb', borderRadius: 8, boxShadow: '0 4px 16px rgba(0,0,0,.12)',
                zIndex: 100, maxHeight: 200, overflowY: 'auto', marginTop: 4
              }}>
                {searchResults.slice(0, 10).map(n => (
                  <div key={n.id} onClick={() => { setSelected(n.id); setSearch(''); }} style={{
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

          <div style={{ width: 1, height: 20, background: '#e5e7eb' }} />

          <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginRight: 4 }}>布局</span>
          {([
            { k: 'force' as LayoutMode, l: '力导向' },
            { k: 'radial' as LayoutMode, l: '辐射' },
            { k: 'tree' as LayoutMode, l: '层级' },
            { k: 'grid' as LayoutMode, l: '网格' },
          ] as const).map(m => (
            <button key={m.k} onClick={() => setViewMode(m.k)} style={{
              padding: '4px 11px', borderRadius: 7, border: 'none', cursor: 'pointer',
              fontSize: 11.5, fontWeight: 500,
              background: viewMode === m.k ? '#4f46e5' : '#f1f5f9',
              color: viewMode === m.k ? '#fff' : '#64748b',
              transition: 'all .15s', fontFamily: 'inherit'
            }}>{m.l}</button>
          ))}

          <div style={{ width: 1, height: 20, background: '#e5e7eb', margin: '0 4px' }} />

          <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginRight: 4 }}>筛选</span>
          {FILTER_OPTIONS.map(f => (
            <button key={f} onClick={() => setFilter(f)} style={{
              padding: '4px 11px', borderRadius: 7, border: 'none', cursor: 'pointer',
              fontSize: 11.5, fontWeight: 500,
              background: filter === f ? (f === 'all' ? '#0f172a' : TYPE_COLORS[f] || '#4f46e5') : '#f1f5f9',
              color: filter === f ? '#fff' : '#64748b',
              transition: 'all .15s', fontFamily: 'inherit'
            }}>{f === 'all' ? '全部' : f}</button>
          ))}

          <div style={{ marginLeft: 'auto', fontSize: 11.5, color: '#94a3b8' }}>
            {simNodes.length} 实体 · {simLinks.length} 关系
            {search && <span style={{ marginLeft: 8, color: '#6366f1' }}>· 搜索结果</span>}
          </div>
        </div>

        {/* SVG */}
        <div style={{ flex: 1, overflow: 'hidden', position: 'relative', background: '#fafbfc' }}>
          <svg ref={svgRef} width="100%" height="100%" style={{ display: 'block' }} />

          {/* Legend */}
          <div style={{
            position: 'absolute', bottom: 12, left: 12, background: 'rgba(255,255,255,.92)',
            border: '1px solid #e5e7eb', borderRadius: 10, padding: '10px 14px', backdropFilter: 'blur(4px)'
          }}>
            <div style={{ fontSize: 10.5, fontWeight: 600, color: '#64748b', marginBottom: 7, letterSpacing: '0.04em', textTransform: 'uppercase' }}>实体类型</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {Object.entries(TYPE_COLORS).filter(([k]) => k !== 'default').map(([t, c]) => (
                <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div style={{ width: 9, height: 9, borderRadius: '50%', background: c }} />
                  <span style={{ fontSize: 11, color: '#374151' }}>{t}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Zoom controls */}
          <div style={{ position: 'absolute', bottom: 12, right: 12, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {[{ label: '+', action: () => { transformRef.current.k = Math.min(3, transformRef.current.k * 1.2); if (svgRef.current) d3.select(svgRef.current).call(d3.zoom<SVGSVGElement, unknown>().transform as any, d3.zoomIdentity.translate(transformRef.current.x, transformRef.current.y).scale(transformRef.current.k)) } }, { label: '−', action: () => { transformRef.current.k = Math.max(0.3, transformRef.current.k / 1.2); if (svgRef.current) d3.select(svgRef.current).call(d3.zoom<SVGSVGElement, unknown>().transform as any, d3.zoomIdentity.translate(transformRef.current.x, transformRef.current.y).scale(transformRef.current.k)) } }, { label: '⊙', action: () => { transformRef.current = { x: 0, y: 0, k: 1 }; if (svgRef.current) d3.select(svgRef.current).call(d3.zoom<SVGSVGElement, unknown>().transform as any, d3.zoomIdentity) } }].map((btn, i) => (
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
              }}>
                {selectedNode.label.slice(0, 2)}
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 600, color: '#1e2433' }}>{selectedNode.label}</div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>{selectedNode.type}</div>
              </div>
            </div>
            {selectedNode.aliases && selectedNode.aliases.length > 0 && (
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

function getNodeRadius(node: KGNode) {
  const imp = (node as any).imp || 'medium'
  return imp === 'high' ? 30 : imp === 'medium' ? 23 : 18
}

function getStaticLayout(nodes: SimNode[], mode: LayoutMode): Record<string, [number, number]> {
  const layout: Record<string, [number, number]> = {}
  const cx = SVG_W / 2
  const cy = SVG_H / 2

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
      const c = i % 5
      const row = Math.floor(i / 5)
      layout[n.id] = [55 + c * 145, 60 + row * 130]
    })
  } else if (mode === 'grid') {
    nodes.forEach((n, i) => {
      const c = i % 5
      const row = Math.floor(i / 5)
      layout[n.id] = [60 + c * 140, 70 + row * 120]
    })
  } else {
    // force fallback - random
    nodes.forEach(n => {
      layout[n.id] = [cx + (Math.random() - 0.5) * 400, cy + (Math.random() - 0.5) * 300]
    })
  }
  return layout
}
