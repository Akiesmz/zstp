import { useState, useEffect, useMemo, useRef } from 'react'
import * as d3 from 'd3'
import type { KGResponse, KGNode } from '../../types'
import { TYPE_COLORS } from '../../types'

interface LocalGraphProps {
  graph: KGResponse | null | undefined
}

type LayoutMode = 'force' | 'radial' | 'tree'
interface SimNode extends KGNode { x?: number; y?: number; fx?: number | null; fy?: number | null }
interface SimLink { source: SimNode; target: SimNode; edge: { label: string } }

const SVG_W = 600
const SVG_H = 400

export function LocalGraph({ graph }: LocalGraphProps) {
  const [, setHov] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<LayoutMode>('force')
  const svgRef = useRef<SVGSVGElement>(null)

  const simNodes = useMemo<SimNode[]>(() => {
    if (!graph) return []
    return graph.nodes.map(n => ({ ...n, x: SVG_W / 2 + (Math.random() - 0.5) * 200, y: SVG_H / 2 + (Math.random() - 0.5) * 150 }))
  }, [graph])

  const simLinks = useMemo<SimLink[]>(() => {
    if (!graph) return []
    const nodeIds = new Set(simNodes.map(n => n.id))
    return graph.edges
      .filter(e => nodeIds.has(e.source) && nodeIds.has(e.target))
      .map(e => ({
        source: simNodes.find(n => n.id === e.source)!,
        target: simNodes.find(n => n.id === e.target)!,
        edge: { label: e.label }
      }))
  }, [graph, simNodes])

  useEffect(() => {
    if (!svgRef.current || simNodes.length === 0) return

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    const g = svg.append('g')

    // Arrow
    const defs = svg.append('defs')
    defs.append('marker')
      .attr('id', 'lg-arrow')
      .attr('markerWidth', 7).attr('markerHeight', 5)
      .attr('refX', 7).attr('refY', 2.5).attr('orient', 'auto')
      .append('polygon').attr('points', '0 0,7 2.5,0 5').attr('fill', '#cbd5e1')

    if (viewMode === 'force' && simLinks.length > 0) {
      const sim = d3.forceSimulation<SimNode>(simNodes)
        .force('link', d3.forceLink<SimNode, SimLink>(simLinks).id(d => d.id).distance(100).strength(0.5))
        .force('charge', d3.forceManyBody().strength(-250))
        .force('center', d3.forceCenter(SVG_W / 2, SVG_H / 2))
        .force('collision', d3.forceCollide<SimNode>().radius(d => getNodeRadius(d) + 8))

      const link = g.append('g').selectAll('line').data(simLinks).enter().append('line')
        .attr('stroke', '#e2e8f0').attr('stroke-width', 1.5).attr('marker-end', 'url(#lg-arrow)')

      const linkLabel = g.append('g').selectAll('text').data(simLinks).enter().append('text')
        .attr('font-size', 9).attr('fill', '#94a3b8').attr('text-anchor', 'middle').text(d => d.edge.label)

      const node = g.append('g').selectAll('g').data(simNodes).enter().append('g').style('cursor', 'pointer')

      node.append('circle')
        .attr('r', d => getNodeRadius(d))
        .attr('fill', d => TYPE_COLORS[d.type] || TYPE_COLORS.default)
        .attr('fill-opacity', 0.85)
        .attr('stroke', d => TYPE_COLORS[d.type] || TYPE_COLORS.default)
        .attr('stroke-width', 1.5)

      node.append('text')
        .attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
        .attr('font-size', 9).attr('fill', '#fff').attr('font-weight', 700).attr('pointer-events', 'none')
        .text(d => d.label.length > 6 ? d.label.slice(0, 5) + '…' : d.label)

      node.on('mouseenter', function(_, d) {
        setHov(d.id)
        d3.select(this).select('circle').attr('fill-opacity', 1).attr('stroke', '#fff').attr('stroke-width', 3)
      }).on('mouseleave', function(_, d) {
        setHov(null)
        d3.select(this).select('circle').attr('fill-opacity', 0.85).attr('stroke', TYPE_COLORS[d.type] || TYPE_COLORS.default).attr('stroke-width', 1.5)
      })

      sim.on('tick', () => {
        link
          .attr('x1', d => d.source.x ?? 0).attr('y1', d => d.source.y ?? 0)
          .attr('x2', d => d.target.x ?? 0).attr('y2', d => d.target.y ?? 0)
        linkLabel.attr('x', d => ((d.source.x ?? 0) + (d.target.x ?? 0)) / 2).attr('y', d => ((d.source.y ?? 0) + (d.target.y ?? 0)) / 2 - 5)
        node.attr('transform', d => `translate(${d.x ?? 0},${d.y ?? 0})`)
      })

      return () => { sim.stop() }
    } else {
      // Static
      const layout = getLayout(simNodes, viewMode)
      g.append('g').selectAll('line').data(simLinks).enter().append('line')
        .attr('x1', d => layout[d.source.id]?.[0] ?? 0).attr('y1', d => layout[d.source.id]?.[1] ?? 0)
        .attr('x2', d => layout[d.target.id]?.[0] ?? 0).attr('y2', d => layout[d.target.id]?.[1] ?? 0)
        .attr('stroke', '#e2e8f0').attr('stroke-width', 1.5).attr('marker-end', 'url(#lg-arrow)')

      g.append('g').selectAll('text').data(simLinks).enter().append('text')
        .attr('x', d => { const sx = layout[d.source.id]?.[0] ?? 0; const tx = layout[d.target.id]?.[0] ?? 0; return (sx + tx) / 2 })
        .attr('y', d => { const sy = layout[d.source.id]?.[1] ?? 0; const ty = layout[d.target.id]?.[1] ?? 0; return (sy + ty) / 2 - 5 })
        .attr('font-size', 9).attr('fill', '#94a3b8').attr('text-anchor', 'middle').text(d => d.edge.label)

      const node = g.append('g').selectAll('g').data(simNodes).enter().append('g')
        .attr('transform', d => `translate(${layout[d.id]?.[0] ?? 0},${layout[d.id]?.[1] ?? 0})`).style('cursor', 'pointer')

      node.append('circle')
        .attr('r', d => getNodeRadius(d))
        .attr('fill', d => TYPE_COLORS[d.type] || TYPE_COLORS.default)
        .attr('fill-opacity', 0.85).attr('stroke', d => TYPE_COLORS[d.type] || TYPE_COLORS.default).attr('stroke-width', 1.5)

      node.append('text')
        .attr('text-anchor', 'middle').attr('dominant-baseline', 'middle')
        .attr('font-size', 9).attr('fill', '#fff').attr('font-weight', 700).attr('pointer-events', 'none')
        .text(d => d.label.length > 6 ? d.label.slice(0, 5) + '…' : d.label)

      node.on('mouseenter', function(_, d) {
        setHov(d.id)
        d3.select(this).select('circle').attr('fill-opacity', 1).attr('stroke', '#fff').attr('stroke-width', 3)
      }).on('mouseleave', function(_, d) {
        setHov(null)
        d3.select(this).select('circle').attr('fill-opacity', 0.85).attr('stroke', TYPE_COLORS[d.type] || TYPE_COLORS.default).attr('stroke-width', 1.5)
      })
    }
  }, [simNodes, simLinks, viewMode])

  if (!graph || graph.nodes.length === 0) {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, color: '#cbd5e1', padding: 20 }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="32" height="32">
          <circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/>
          <line x1="12" y1="7" x2="5" y2="17"/><line x1="12" y1="7" x2="19" y2="17"/>
        </svg>
        <span style={{ fontSize: 12 }}>选择带图谱的回答</span>
        <span style={{ fontSize: 11 }}>查看局部知识图谱</span>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', gap: 4, padding: '8px 10px', borderBottom: '1px solid #f1f5f9', alignItems: 'center', flexShrink: 0 }}>
        {([
          { k: 'force' as LayoutMode, l: '力导向' },
          { k: 'radial' as LayoutMode, l: '辐射' },
          { k: 'tree' as LayoutMode, l: '层级' },
        ] as const).map(m => (
          <button key={m.k} onClick={() => setViewMode(m.k)} style={{
            padding: '3px 9px', borderRadius: 6, border: 'none', cursor: 'pointer',
            fontSize: 10.5, fontWeight: 500,
            background: viewMode === m.k ? '#4f46e5' : '#f1f5f9',
            color: viewMode === m.k ? '#fff' : '#64748b',
            transition: 'all .15s', fontFamily: 'inherit'
          }}>{m.l}</button>
        ))}
        <div style={{ marginLeft: 'auto', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {(['Model', 'Concept', 'Algorithm'] as const).map(t => (
            <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
              <div style={{ width: 7, height: 7, borderRadius: '50%', background: TYPE_COLORS[t] }} />
              <span style={{ fontSize: 9.5, color: '#94a3b8' }}>{t}</span>
            </div>
          ))}
        </div>
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${SVG_W} ${SVG_H}`} style={{ flex: 1, width: '100%' }} />
    </div>
  )
}

function getNodeRadius(node: KGNode) {
  const imp = (node as any).imp || 'medium'
  return imp === 'high' ? 28 : imp === 'medium' ? 22 : 17
}

function getLayout(nodes: SimNode[], mode: LayoutMode): Record<string, [number, number]> {
  const layout: Record<string, [number, number]> = {}
  const cx = SVG_W / 2, cy = SVG_H / 2
  if (mode === 'radial') {
    nodes.forEach((n, i) => {
      if (i === 0) layout[n.id] = [cx, cy]
      else {
        const r = i < 4 ? 100 : 170
        const a = ((i - 1) / Math.max(nodes.length - 1, 1)) * Math.PI * 2 - Math.PI / 2
        layout[n.id] = [cx + r * Math.cos(a), cy + r * Math.sin(a)]
      }
    })
  } else if (mode === 'tree') {
    nodes.forEach((n, i) => {
      const c = i % 4, row = Math.floor(i / 4)
      layout[n.id] = [70 + c * 155, 70 + row * 120]
    })
  }
  return layout
}
