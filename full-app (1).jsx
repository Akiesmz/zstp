import { useState, useRef, useEffect } from "react";

/* ══════════════════════════════════════════════════════
   MOCK DATA
══════════════════════════════════════════════════════ */
const MOCK_USER = { name: "张研究员", email: "zhang@lab.edu.cn", role: "研究员", avatar: null };
const MOCK_CHATS = [
  { id: 1, title: "神经网络基础概念解析", time: "10:32" },
  { id: 2, title: "Transformer架构原理", time: "09:15" },
  { id: 3, title: "RAG检索增强原理", time: "昨天" },
  { id: 4, title: "知识图谱构建方法", time: "昨天" },
  { id: 5, title: "BERT预训练过程", time: "周一" },
];
const MOCK_DOCS = [
  { id: 1, name: "深度学习基础教材.pdf",  size: "3.2 MB", date: "2026-03-10", chunks: 128, cat: "education" },
  { id: 2, name: "NLP研究综述2024.pdf",   size: "1.8 MB", date: "2026-03-09", chunks: 74,  cat: "science"   },
  { id: 3, name: "知识图谱导论.docx",     size: "2.1 MB", date: "2026-03-08", chunks: 96,  cat: "technology" },
  { id: 4, name: "Transformer综述.pdf",   size: "4.5 MB", date: "2026-03-07", chunks: 210, cat: "technology" },
];
const MOCK_MESSAGES = [
  { id: 1, role: "user",      content: "什么是注意力机制？它在Transformer中如何工作？", time: "10:30" },
  {
    id: 2, role: "assistant", time: "10:31",
    content: "注意力机制[1]是一种让模型关注输入序列中不同位置的方法。在Transformer中，它通过计算Query、Key、Value三个矩阵[2]来实现。\n\n具体来说，**自注意力（Self-Attention）**[3]允许序列中每个位置关注所有其他位置，计算公式为：\n\nAttention(Q,K,V) = softmax(QKᵀ/√d_k)V\n\n这使得模型能够捕获长距离依赖关系[4]，这是RNN难以做到的。多头注意力则进一步扩展了这一能力[5]。",
    refs: [
      { idx:1, doc:"Transformer架构详解.pdf", section:"第3章 注意力机制",  page:42, score:0.96, text:"注意力机制（Attention Mechanism）最早由Bahdanau等人在2015年提出，用于解决序列到序列模型中的信息瓶颈问题。其核心思想是让模型在生成每个输出时，能够动态地关注输入序列中的不同部分，而不是将所有信息压缩到一个固定长度的向量中。" },
      { idx:2, doc:"深度学习基础教材.pdf",    section:"第7章 Transformer",  page:187,score:0.91, text:"在Transformer中，注意力函数将Query（查询）、Key（键）和Value（值）作为输入。通过计算Query与所有Key的相似度，得到权重，再对Value进行加权求和，得到输出。" },
      { idx:3, doc:"Transformer架构详解.pdf", section:"第3.2节 自注意力",   page:45, score:0.89, text:"自注意力机制（Self-Attention）是Transformer的核心组件。自注意力的Q、K、V均来自同一序列，使每个位置都能直接关注到其他所有位置，有效捕获序列内部的依赖关系。" },
      { idx:4, doc:"NLP前沿综述2024.pdf",     section:"第2章 序列建模",     page:23, score:0.85, text:"长距离依赖是序列建模中的核心挑战。传统RNN面临梯度消失问题，注意力机制通过直接建立任意两个位置之间的连接从根本上解决了这一问题。" },
      { idx:5, doc:"深度学习基础教材.pdf",    section:"第7.3节 多头注意力", page:192,score:0.82, text:"多头注意力通过将注意力机制并行化增强模型表达能力。将输入投影到h个不同子空间，各头独立进行注意力计算，最后拼接并线性变换。" },
    ],
    graph: {
      nodes: [
        { id:"n1", label:"注意力机制",    type:"Concept",   imp:"high",   desc:"序列模型的核心组件" },
        { id:"n2", label:"Transformer",   type:"Model",     imp:"high",   desc:"基于自注意力的架构" },
        { id:"n3", label:"Q/K/V矩阵",    type:"Concept",   imp:"medium", desc:"注意力的三要素" },
        { id:"n4", label:"自注意力",      type:"Algorithm", imp:"medium", desc:"序列内部注意力" },
        { id:"n5", label:"多头注意力",    type:"Algorithm", imp:"medium", desc:"并行多子空间注意力" },
        { id:"n6", label:"RNN",           type:"Model",     imp:"low",    desc:"循环神经网络" },
        { id:"n7", label:"长距离依赖",    type:"Concept",   imp:"low",    desc:"跨时间步的关联" },
        { id:"n8", label:"BERT",          type:"Model",     imp:"low",    desc:"预训练语言模型" },
      ],
      edges: [
        { s:"n2",t:"n1",rel:"使用" },{ s:"n1",t:"n3",rel:"包含" },{ s:"n4",t:"n1",rel:"属于" },
        { s:"n5",t:"n4",rel:"扩展" },{ s:"n2",t:"n6",rel:"优于" },{ s:"n4",t:"n7",rel:"解决" },
        { s:"n8",t:"n2",rel:"基于" },
      ],
    },
  },
  { id:3, role:"user", content:"多头注意力和单头注意力有什么本质区别？", time:"10:33" },
  {
    id:4, role:"assistant", time:"10:34",
    content:"多头注意力的本质是**并行的多视角特征提取**[1]。\n\n单头注意力只能在一个语义子空间中建立关联，而多头注意力将模型维度分割为h份，每头独立学习不同的注意力模式[2]。\n\n实验表明，不同注意力头会自动分化，有的关注语法关系，有的关注语义关系[3]，共同协作产生更丰富的表示。",
    refs: [
      { idx:1, doc:"Transformer架构详解.pdf", section:"第3.3节 多头注意力分析", page:48, score:0.93, text:"多头注意力机制的核心在于其并行的多视角特征提取能力。通过在不同的表示子空间中执行注意力操作，模型能够同时捕获序列的多种语义信息。" },
      { idx:2, doc:"深度学习基础教材.pdf",    section:"第7.3节 多头注意力",     page:193,score:0.88, text:"在多头注意力中，输入向量被线性投影到h个不同的低维子空间，每个子空间对应一个注意力头，不同的头可以学习关注不同类型的依赖关系。" },
      { idx:3, doc:"NLP前沿综述2024.pdf",     section:"第3章 注意力可解释性",   page:67, score:0.79, text:"对Transformer注意力头的可视化分析发现，不同的注意力头在训练后会自然地分化出不同的功能：部分头关注句法依存关系，部分头捕获共指关系。" },
    ],
    graph: null,
  },
];
const KG_NODES = [
  { id:"kn1",  label:"神经网络",    type:"Concept",    imp:"high",   desc:"深度学习基础结构", x:300, y:160 },
  { id:"kn2",  label:"Transformer", type:"Model",      imp:"high",   desc:"注意力机制架构",   x:160, y:80  },
  { id:"kn3",  label:"BERT",        type:"Model",      imp:"high",   desc:"预训练语言模型",   x:440, y:80  },
  { id:"kn4",  label:"GPT",         type:"Model",      imp:"medium", desc:"生成式预训练模型", x:500, y:200 },
  { id:"kn5",  label:"注意力机制",  type:"Algorithm",  imp:"medium", desc:"权重分配机制",     x:80,  y:200 },
  { id:"kn6",  label:"深度学习",    type:"Concept",    imp:"medium", desc:"多层神经网络学习", x:300, y:290 },
  { id:"kn7",  label:"NLP",         type:"Task",       imp:"medium", desc:"自然语言处理",     x:160, y:360 },
  { id:"kn8",  label:"知识图谱",    type:"Concept",    imp:"medium", desc:"结构化知识表示",   x:440, y:360 },
  { id:"kn9",  label:"图神经网络",  type:"Algorithm",  imp:"low",    desc:"图结构数据学习",   x:550, y:310 },
  { id:"kn10", label:"词向量",      type:"Concept",    imp:"low",    desc:"词语的向量表示",   x:60,  y:310 },
];
const KG_EDGES = [
  { s:"kn1",t:"kn2",rel:"包含" },{ s:"kn1",t:"kn5",rel:"使用" },{ s:"kn2",t:"kn3",rel:"衍生" },
  { s:"kn2",t:"kn4",rel:"衍生" },{ s:"kn5",t:"kn2",rel:"支撑" },{ s:"kn6",t:"kn1",rel:"包含" },
  { s:"kn7",t:"kn3",rel:"应用" },{ s:"kn7",t:"kn4",rel:"应用" },{ s:"kn8",t:"kn9",rel:"使用" },
  { s:"kn6",t:"kn10",rel:"包含" },{ s:"kn8",t:"kn7",rel:"增强" },
];
const OUTLINE_SECTIONS = [
  { id:"s1", title:"第一章 知识图谱概述",    sub:["1.1 定义与发展历史","1.2 核心概念","1.3 应用场景"] },
  { id:"s2", title:"第二章 构建方法",        sub:["2.1 实体识别","2.2 关系抽取","2.3 知识融合"] },
  { id:"s3", title:"第三章 查询与推理",      sub:["3.1 SPARQL查询","3.2 图神经网络","3.3 链接预测"] },
  { id:"s4", title:"第四章 应用与实践",      sub:["4.1 问答系统","4.2 推荐系统","4.3 搜索引擎"] },
];

/* ══════════════════════════════════════════════════════
   CONSTANTS
══════════════════════════════════════════════════════ */
const TYPE_COLOR = { Model:"#6366f1",Concept:"#10b981",Algorithm:"#f59e0b",Task:"#06b6d4",Researcher:"#ef4444",Dataset:"#8b5cf6",default:"#64748b" };
const REL_COLOR  = { 使用:"#6366f1",包含:"#10b981",属于:"#f59e0b",扩展:"#06b6d4",优于:"#ef4444",解决:"#8b5cf6",基于:"#f97316",衍生:"#ec4899",支撑:"#14b8a6",应用:"#a855f7",增强:"#0ea5e9",default:"#94a3b8" };

const NAV_ITEMS = [
  { key:"chat",      label:"智能问答",  emoji:"💬" },
  { key:"documents", label:"文档管理",  emoji:"📁" },
  { key:"knowledge", label:"知识图谱",  emoji:"🕸" },
  { key:"outline",   label:"文档大纲",  emoji:"📋" },
];
const PAGE_META = {
  chat:      { title:"智能问答",  sub:"基于知识图谱的多轮对话" },
  documents: { title:"文档管理",  sub:"管理您的知识库文档" },
  knowledge: { title:"知识图谱",  sub:"探索实体关系网络" },
  outline:   { title:"文档大纲",  sub:"浏览文档结构与内容" },
};

/* ══════════════════════════════════════════════════════
   SMALL COMPONENTS
══════════════════════════════════════════════════════ */
function Avt({ src, name, size=32, fs=13 }) {
  return (
    <div style={{ width:size,height:size,borderRadius:"50%",flexShrink:0,background:src?"transparent":"linear-gradient(135deg,#4f46e5,#7c3aed)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:fs,fontWeight:700,color:"#fff",overflow:"hidden" }}>
      {src ? <img src={src} style={{width:"100%",height:"100%",objectFit:"cover"}} alt=""/> : (name?.[0]||"用")}
    </div>
  );
}

function RefChip({ n, active, onClick }) {
  return (
    <sup onClick={onClick} style={{ display:"inline-flex",alignItems:"center",justifyContent:"center",width:16,height:16,borderRadius:"50%",fontSize:9,fontWeight:700,background:active?"#4f46e5":"#e0e7ff",color:active?"#fff":"#4f46e5",cursor:"pointer",margin:"0 1px",verticalAlign:"super",transition:"all .15s",lineHeight:1,boxShadow:active?"0 2px 6px rgba(79,70,229,.4)":"none" }}>{n}</sup>
  );
}

function MsgContent({ content, refs, activeRef, onRefClick }) {
  const parts = content.split(/\[(\d+)\]/g);
  return (
    <div style={{fontSize:14,lineHeight:1.78,color:"#1e2433"}}>
      {parts.map((part,i) => {
        if (i%2===1) { const n=parseInt(part); return <RefChip key={i} n={n} active={activeRef===n} onClick={()=>onRefClick(n)}/>; }
        return part.split(/(\*\*[^*]+\*\*)/g).map((seg,j) => {
          if (seg.startsWith("**")&&seg.endsWith("**")) return <strong key={j} style={{color:"#0f172a",fontWeight:600}}>{seg.slice(2,-2)}</strong>;
          return seg.split("\n").map((ln,k,arr) => <span key={k}>{ln}{k<arr.length-1?<br/>:null}</span>);
        });
      })}
    </div>
  );
}

function SourceCard({ r, active, onActivate }) {
  const [open,setOpen] = useState(false);
  useEffect(()=>{ if(active) setOpen(true); },[active]);
  return (
    <div onClick={()=>{setOpen(o=>!o);onActivate();}} style={{ border:`1.5px solid ${active?"#6366f1":"#e5e7eb"}`,borderRadius:10,marginBottom:8,cursor:"pointer",background:active?"#f5f3ff":"#fff",transition:"all .2s",boxShadow:active?"0 2px 12px rgba(99,102,241,.15)":"0 1px 3px rgba(0,0,0,.04)" }}>
      <div style={{padding:"10px 12px",display:"flex",alignItems:"flex-start",gap:8}}>
        <div style={{width:22,height:22,borderRadius:6,background:"#eef2ff",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,fontSize:10,fontWeight:700,color:"#4f46e5"}}>{r.idx}</div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:12,fontWeight:600,color:"#1e2433",marginBottom:2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{r.doc}</div>
          <div style={{fontSize:11,color:"#94a3b8"}}>{r.section} · p.{r.page}</div>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:5,flexShrink:0}}>
          <div style={{width:40,height:4,borderRadius:99,background:"#e5e7eb",overflow:"hidden"}}><div style={{width:`${r.score*100}%`,height:"100%",background:"linear-gradient(90deg,#6366f1,#8b5cf6)",borderRadius:99}}/></div>
          <span style={{fontSize:10,color:"#6366f1",fontWeight:600}}>{Math.round(r.score*100)}%</span>
        </div>
      </div>
      {open && (
        <div style={{padding:"0 12px 12px"}}>
          <div style={{background:active?"#ede9fe":"#f8fafc",borderRadius:8,padding:"10px 12px",fontSize:12.5,color:"#374151",lineHeight:1.75,borderLeft:`3px solid ${active?"#6366f1":"#d1d5db"}`}}>{r.text}</div>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   LOCAL KNOWLEDGE GRAPH
══════════════════════════════════════════════════════ */
const NODE_POS = { n1:[300,200],n2:[160,100],n3:[440,100],n4:[160,300],n5:[440,300],n6:[80,210],n7:[300,340],n8:[520,210] };

function LocalGraph({ graph }) {
  const [hov,setHov] = useState(null);
  const [viewMode,setViewMode] = useState("force");
  if (!graph) return (
    <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:8,color:"#cbd5e1",padding:20}}>
      <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><line x1="12" y1="7" x2="5" y2="17"/><line x1="12" y1="7" x2="19" y2="17"/></svg>
      <span style={{fontSize:12}}>选择带图谱的回答</span>
      <span style={{fontSize:11}}>查看局部知识图谱</span>
    </div>
  );
  const getPos=(nid,idx,total)=>{
    if(viewMode==="force") return NODE_POS[nid]||[300,200];
    if(viewMode==="radial"){ const cx=300,cy=200; if(idx===0) return [cx,cy]; const r=idx<4?100:170; const a=((idx-1)/Math.max(total-1,1))*Math.PI*2-Math.PI/2; return [cx+r*Math.cos(a),cy+r*Math.sin(a)]; }
    if(viewMode==="tree"){ const c=idx%4,row=Math.floor(idx/4); return [70+c*155,70+row*120]; }
    return [300,200];
  };
  const posMap={};
  graph.nodes.forEach((n,i)=>{ posMap[n.id]=getPos(n.id,i,graph.nodes.length); });
  return (
    <div style={{display:"flex",flexDirection:"column",height:"100%"}}>
      <div style={{display:"flex",gap:4,padding:"8px 10px",borderBottom:"1px solid #f1f5f9",alignItems:"center",flexShrink:0}}>
        {[{k:"force",l:"力导向"},{k:"radial",l:"辐射"},{k:"tree",l:"层级"}].map(m=>(
          <button key={m.k} onClick={()=>setViewMode(m.k)} style={{padding:"3px 9px",borderRadius:6,border:"none",cursor:"pointer",fontSize:10.5,fontWeight:500,background:viewMode===m.k?"#4f46e5":"#f1f5f9",color:viewMode===m.k?"#fff":"#64748b",transition:"all .15s",fontFamily:"inherit"}}>{m.l}</button>
        ))}
        <div style={{marginLeft:"auto",display:"flex",flexWrap:"wrap",gap:6}}>
          {[["Model","#6366f1"],["Concept","#10b981"],["Algorithm","#f59e0b"]].map(([t,c])=>(
            <div key={t} style={{display:"flex",alignItems:"center",gap:3}}><div style={{width:7,height:7,borderRadius:"50%",background:c}}/><span style={{fontSize:9.5,color:"#94a3b8"}}>{t}</span></div>
          ))}
        </div>
      </div>
      <svg viewBox="0 0 600 400" style={{flex:1,width:"100%"}}>
        <defs><marker id="lkarrow" markerWidth="7" markerHeight="5" refX="7" refY="2.5" orient="auto"><polygon points="0 0,7 2.5,0 5" fill="#cbd5e1"/></marker></defs>
        {graph.edges.map((e,i)=>{
          const [x1,y1]=posMap[e.s]||[0,0],[x2,y2]=posMap[e.t]||[0,0];
          const mx=(x1+x2)/2,my=(y1+y2)/2,color=REL_COLOR[e.rel]||REL_COLOR.default;
          const act=hov===e.s||hov===e.t;
          return <g key={i}><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={act?color:"#e2e8f0"} strokeWidth={act?2:1.5} strokeOpacity={act?1:0.6} markerEnd="url(#lkarrow)" style={{transition:"all .2s"}}/><text x={mx} y={my-5} textAnchor="middle" fontSize={10} fill={act?color:"#94a3b8"} fontWeight={act?"600":"400"} style={{transition:"all .2s"}}>{e.rel}</text></g>;
        })}
        {graph.nodes.map((n)=>{
          const [cx,cy]=posMap[n.id]||[300,200],color=TYPE_COLOR[n.type]||TYPE_COLOR.default;
          const r=n.imp==="high"?28:n.imp==="medium"?22:17,act=hov===n.id;
          return (
            <g key={n.id} onMouseEnter={()=>setHov(n.id)} onMouseLeave={()=>setHov(null)} style={{cursor:"pointer"}}>
              <circle cx={cx} cy={cy} r={r+(act?4:0)} fill={color} fillOpacity={act?1:0.85} stroke={act?"#fff":color+"40"} strokeWidth={act?3:1.5} filter={act?`drop-shadow(0 3px 8px ${color}66)`:"none"} style={{transition:"all .2s"}}/>
              <text x={cx} y={cy+1} textAnchor="middle" dominantBaseline="middle" fontSize={n.imp==="high"?10:9} fill="#fff" fontWeight="700" pointerEvents="none">{n.label.length>6?n.label.slice(0,5)+"…":n.label}</text>
              {act&&<><rect x={cx-72} y={cy+r+6} width={144} height={36} rx={6} fill="#1e293b" fillOpacity={0.92}/><text x={cx} y={cy+r+19} textAnchor="middle" fontSize={11} fill="#fff" fontWeight="600">{n.label}</text><text x={cx} y={cy+r+32} textAnchor="middle" fontSize={9} fill="#94a3b8">{n.desc}</text></>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   CHAT HISTORY ITEM
══════════════════════════════════════════════════════ */
function ChatItem({ chat, active, onSelect, onRename, onDelete }) {
  const [editing,setEditing]=useState(false);
  const [title,setTitle]=useState(chat.title);
  const [hover,setHover]=useState(false);
  const inp=useRef();
  useEffect(()=>{ if(editing) inp.current?.focus(); },[editing]);
  const commit=()=>{ setEditing(false); if(title.trim()) onRename(chat.id,title.trim()); else setTitle(chat.title); };
  return (
    <div onClick={()=>!editing&&onSelect(chat)} onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} style={{padding:"8px 10px",borderRadius:9,cursor:"pointer",marginBottom:2,background:active?"#eef2ff":hover?"#f8fafc":"transparent",transition:"background .12s",display:"flex",alignItems:"center",gap:6}}>
      <svg viewBox="0 0 24 24" fill="none" stroke={active?"#4f46e5":"#cbd5e1"} strokeWidth="1.8" strokeLinecap="round" width="12" height="12" style={{flexShrink:0}}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
      {editing
        ? <input ref={inp} value={title} onChange={e=>setTitle(e.target.value)} onBlur={commit} onKeyDown={e=>{if(e.key==="Enter")commit();if(e.key==="Escape"){setEditing(false);setTitle(chat.title);}}} onClick={e=>e.stopPropagation()} style={{flex:1,fontSize:12.5,border:"none",outline:"none",background:"transparent",fontFamily:"inherit",color:"#1e2433"}}/>
        : <span style={{flex:1,fontSize:12.5,color:active?"#4f46e5":"#64748b",fontWeight:active?500:400,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{chat.title}</span>
      }
      {(hover||active)&&!editing&&(
        <div style={{display:"flex",gap:1,flexShrink:0}} onClick={e=>e.stopPropagation()}>
          {[{icon:"✏",title:"重命名",act:()=>setEditing(true),danger:false},{icon:"✕",title:"删除",act:()=>onDelete(chat.id),danger:true}].map(btn=>(
            <button key={btn.icon} onClick={btn.act} title={btn.title} style={{width:20,height:20,borderRadius:5,border:"none",background:"none",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:10,color:"#94a3b8",transition:"all .12s"}} onMouseEnter={e=>{e.currentTarget.style.background=btn.danger?"#fee2e2":"#e0e7ff";e.currentTarget.style.color=btn.danger?"#ef4444":"#4f46e5";}} onMouseLeave={e=>{e.currentTarget.style.background="none";e.currentTarget.style.color="#94a3b8";}}>{btn.icon}</button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   USER PANEL (bottom of sidebar)
══════════════════════════════════════════════════════ */
function UserPanel({ user, onEdit }) {
  const [open,setOpen]=useState(false);
  const ref=useRef();
  useEffect(()=>{ const h=e=>{if(ref.current&&!ref.current.contains(e.target))setOpen(false);}; document.addEventListener("mousedown",h); return()=>document.removeEventListener("mousedown",h); },[]);
  return (
    <div ref={ref} style={{position:"relative"}}>
      <div onClick={()=>setOpen(o=>!o)} style={{display:"flex",alignItems:"center",gap:9,padding:"12px 14px",borderTop:"1px solid #f1f5f9",cursor:"pointer",transition:"background .15s",background:open?"#f8fafc":"transparent"}}>
        <Avt src={user.avatar} name={user.name} size={32} fs={13}/>
        <div style={{flex:1,minWidth:0}}>
          <div style={{fontSize:13,fontWeight:600,color:"#1e2433",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{user.name}</div>
          <div style={{fontSize:11,color:"#94a3b8"}}>{user.role}</div>
        </div>
        <svg viewBox="0 0 24 24" fill="none" stroke="#cbd5e1" strokeWidth="2" strokeLinecap="round" width="13" height="13"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg>
      </div>
      {open&&(
        <div style={{position:"absolute",bottom:"calc(100% + 6px)",left:10,right:10,background:"#fff",border:"1px solid #e5e7eb",borderRadius:12,boxShadow:"0 8px 32px rgba(0,0,0,.12)",overflow:"hidden",animation:"slideUp .15s ease",zIndex:500}}>
          <div style={{padding:"14px",borderBottom:"1px solid #f5f5f5",display:"flex",gap:10,alignItems:"center"}}>
            <Avt src={user.avatar} name={user.name} size={40} fs={16}/>
            <div><div style={{fontSize:14,fontWeight:600,color:"#1e2433"}}>{user.name}</div><div style={{fontSize:11,color:"#94a3b8",marginTop:1}}>{user.email}</div></div>
          </div>
          {[{icon:"✏️",label:"编辑资料",act:()=>{onEdit();setOpen(false);}},{icon:"⚙️",label:"系统设置",act:()=>{}}].map(item=>(
            <button key={item.label} onClick={item.act} style={{display:"flex",alignItems:"center",gap:8,padding:"10px 14px",fontSize:13,color:"#374151",cursor:"pointer",border:"none",background:"none",width:"100%",textAlign:"left",fontFamily:"inherit"}} onMouseEnter={e=>e.currentTarget.style.background="#f8f9fa"} onMouseLeave={e=>e.currentTarget.style.background="none"}>{item.icon} {item.label}</button>
          ))}
          <div style={{height:1,background:"#f5f5f5"}}/>
          <button style={{display:"flex",alignItems:"center",gap:8,padding:"10px 14px",fontSize:13,color:"#ef4444",cursor:"pointer",border:"none",background:"none",width:"100%",textAlign:"left",fontFamily:"inherit"}} onMouseEnter={e=>e.currentTarget.style.background="#fff5f5"} onMouseLeave={e=>e.currentTarget.style.background="none"}>🚪 退出登录</button>
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   EDIT MODAL
══════════════════════════════════════════════════════ */
function EditModal({ user, onSave, onClose }) {
  const [form,setForm]=useState({...user});
  const fileRef=useRef();
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.45)",zIndex:9999,display:"flex",alignItems:"center",justifyContent:"center",animation:"fadeIn .2s"}} onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div style={{background:"#fff",borderRadius:16,width:400,maxWidth:"92vw",boxShadow:"0 24px 64px rgba(0,0,0,.15)",animation:"slideUp .2s ease"}}>
        <div style={{padding:"22px 24px 0",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <span style={{fontFamily:"'Noto Serif SC',serif",fontSize:17,fontWeight:600}}>编辑个人资料</span>
          <button onClick={onClose} style={{width:28,height:28,borderRadius:"50%",border:"1.5px solid #e5e7eb",background:"none",cursor:"pointer",fontSize:13,color:"#9ca3af",display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>
        </div>
        <div style={{padding:24}}>
          <div style={{display:"flex",flexDirection:"column",alignItems:"center",marginBottom:24}}>
            <div onClick={()=>fileRef.current?.click()} style={{cursor:"pointer",position:"relative",marginBottom:8}}>
              <Avt src={form.avatar} name={form.name} size={72} fs={26}/>
              <div style={{position:"absolute",bottom:0,right:0,width:22,height:22,borderRadius:"50%",background:"#4f46e5",display:"flex",alignItems:"center",justifyContent:"center",fontSize:11,color:"#fff",border:"2px solid #fff"}}>✏</div>
            </div>
            <input type="file" accept="image/*" ref={fileRef} style={{display:"none"}} onChange={e=>{ const f=e.target.files[0];if(!f)return; const r=new FileReader();r.onload=ev=>setForm(p=>({...p,avatar:ev.target.result}));r.readAsDataURL(f); }}/>
            <span style={{fontSize:11,color:"#94a3b8"}}>点击更换头像</span>
          </div>
          {[["name","姓名"],["email","邮箱"],["role","职位 / 角色"]].map(([k,label])=>(
            <div key={k} style={{marginBottom:16}}>
              <label style={{display:"block",fontSize:11,fontWeight:600,color:"#6b7280",marginBottom:5,textTransform:"uppercase",letterSpacing:"0.05em"}}>{label}</label>
              <input value={form[k]||""} onChange={e=>setForm(p=>({...p,[k]:e.target.value}))} style={{width:"100%",padding:"9px 12px",border:"1.5px solid #e5e7eb",borderRadius:8,fontSize:14,fontFamily:"inherit",outline:"none",boxSizing:"border-box",background:"#fafafa"}} onFocus={e=>{e.target.style.borderColor="#4f46e5";e.target.style.boxShadow="0 0 0 3px rgba(79,70,229,.1)";}} onBlur={e=>{e.target.style.borderColor="#e5e7eb";e.target.style.boxShadow="none";}}/>
            </div>
          ))}
        </div>
        <div style={{padding:"0 24px 24px",display:"flex",gap:10,justifyContent:"flex-end"}}>
          <button onClick={onClose} style={{padding:"9px 20px",borderRadius:8,fontSize:13,fontFamily:"inherit",cursor:"pointer",background:"#f3f4f6",border:"1.5px solid #e5e7eb",color:"#374151"}}>取消</button>
          <button onClick={()=>{onSave(form);onClose();}} style={{padding:"9px 20px",borderRadius:8,fontSize:13,fontFamily:"inherit",cursor:"pointer",background:"#4f46e5",border:"none",color:"#fff",fontWeight:500}}>保存</button>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   PAGE: DOCUMENTS
══════════════════════════════════════════════════════ */
function DocsPage() {
  const [docs,setDocs]=useState(MOCK_DOCS);
  const [editingId,setEditingId]=useState(null);
  const [editName,setEditName]=useState("");
  return (
    <div style={{height:"100%",overflowY:"auto",padding:28}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:24}}>
        <div><div style={{fontSize:15,fontWeight:600,color:"#1e2433"}}>已上传文档</div><div style={{fontSize:12,color:"#94a3b8",marginTop:2}}>共 {docs.length} 份 · 点击文档卡片跳转大纲</div></div>
        <button style={{padding:"9px 16px",background:"#4f46e5",color:"#fff",border:"none",borderRadius:9,cursor:"pointer",fontSize:13,fontFamily:"inherit",fontWeight:500,display:"flex",alignItems:"center",gap:7,boxShadow:"0 3px 10px rgba(79,70,229,.3)",transition:"all .15s"}} onMouseEnter={e=>e.currentTarget.style.background="#4338ca"} onMouseLeave={e=>e.currentTarget.style.background="#4f46e5"}>
          <span style={{fontSize:16,lineHeight:1}}>+</span> 上传文档
        </button>
      </div>
      {/* Drop zone */}
      <div style={{border:"2px dashed #c7d2fe",borderRadius:12,padding:"28px 24px",textAlign:"center",marginBottom:24,background:"#fafbff",cursor:"pointer",transition:"all .15s"}} onMouseEnter={e=>{e.currentTarget.style.borderColor="#818cf8";e.currentTarget.style.background="#eef2ff";}} onMouseLeave={e=>{e.currentTarget.style.borderColor="#c7d2fe";e.currentTarget.style.background="#fafbff";}}>
        <div style={{fontSize:32,marginBottom:10}}>📂</div>
        <div style={{fontSize:14,fontWeight:500,color:"#374151",marginBottom:4}}>拖拽文件到此处，或点击上传</div>
        <div style={{fontSize:12,color:"#9ca3af"}}>支持 PDF · Word · Markdown · TXT · 最大 20MB</div>
      </div>
      {/* Doc grid */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:14}}>
        {docs.map(doc=>(
          <div key={doc.id} style={{padding:"16px",border:"1px solid #eaecf0",borderRadius:12,background:"#fff",transition:"all .18s",boxShadow:"0 1px 4px rgba(0,0,0,.04)",cursor:"pointer"}} onMouseEnter={e=>{e.currentTarget.style.boxShadow="0 4px 16px rgba(79,70,229,.12)";e.currentTarget.style.borderColor="#c7d2fe";}} onMouseLeave={e=>{e.currentTarget.style.boxShadow="0 1px 4px rgba(0,0,0,.04)";e.currentTarget.style.borderColor="#eaecf0";}}>
            <div style={{display:"flex",gap:12,alignItems:"flex-start"}}>
              <div style={{width:42,height:42,borderRadius:10,background:"#eef2ff",display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,flexShrink:0}}>📄</div>
              <div style={{flex:1,minWidth:0}}>
                {editingId===doc.id
                  ? <input autoFocus value={editName} onChange={e=>setEditName(e.target.value)} onBlur={()=>{setDocs(d=>d.map(x=>x.id===doc.id?{...x,name:editName||x.name}:x));setEditingId(null);}} onKeyDown={e=>{if(e.key==="Enter"){setDocs(d=>d.map(x=>x.id===doc.id?{...x,name:editName||x.name}:x));setEditingId(null);}}} onClick={e=>e.stopPropagation()} style={{width:"100%",fontSize:13,fontWeight:500,border:"1.5px solid #6366f1",borderRadius:6,padding:"2px 6px",outline:"none",fontFamily:"inherit"}}/>
                  : <div style={{fontSize:13,fontWeight:500,color:"#1e2433",marginBottom:3,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{doc.name}</div>
                }
                <div style={{fontSize:11.5,color:"#94a3b8"}}>{doc.size} · {doc.date}</div>
                <div style={{marginTop:8,display:"flex",alignItems:"center",gap:6}}>
                  <div style={{display:"inline-flex",alignItems:"center",gap:5,background:"#f0fdf4",border:"1px solid #bbf7d0",borderRadius:20,padding:"2px 9px"}}>
                    <div style={{width:5,height:5,borderRadius:"50%",background:"#22c55e"}}/>
                    <span style={{fontSize:10.5,color:"#16a34a",fontWeight:500}}>{doc.chunks} 分块</span>
                  </div>
                </div>
              </div>
            </div>
            <div style={{display:"flex",gap:6,marginTop:12,justifyContent:"flex-end"}} onClick={e=>e.stopPropagation()}>
              {[{icon:"✏",label:"重命名",act:()=>{setEditingId(doc.id);setEditName(doc.name.replace(/\.[^.]+$/,""));}},{icon:"🗑",label:"删除",act:()=>setDocs(d=>d.filter(x=>x.id!==doc.id)),danger:true}].map(btn=>(
                <button key={btn.icon} onClick={btn.act} style={{padding:"4px 10px",borderRadius:7,border:`1px solid ${btn.danger?"#fecaca":"#e5e7eb"}`,background:btn.danger?"#fff5f5":"#fafafa",fontSize:11.5,color:btn.danger?"#ef4444":"#64748b",cursor:"pointer",fontFamily:"inherit",transition:"all .12s"}} onMouseEnter={e=>{e.currentTarget.style.background=btn.danger?"#fee2e2":"#eef2ff";}} onMouseLeave={e=>{e.currentTarget.style.background=btn.danger?"#fff5f5":"#fafafa";}}>{btn.icon} {btn.label}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   PAGE: FULL KNOWLEDGE GRAPH
══════════════════════════════════════════════════════ */
function KGPage() {
  const [hov,setHov]=useState(null);
  const [selected,setSelected]=useState(null);
  const [viewMode,setViewMode]=useState("force");
  const [filter,setFilter]=useState("all");

  const filteredNodes=filter==="all"?KG_NODES:KG_NODES.filter(n=>n.type===filter||n.imp==="high");
  const filteredIds=new Set(filteredNodes.map(n=>n.id));
  const filteredEdges=KG_EDGES.filter(e=>filteredIds.has(e.s)&&filteredIds.has(e.t));

  const getPos=(id,idx,total)=>{
    const base=KG_NODES.find(n=>n.id===id)||{x:300,y:200};
    if(viewMode==="force") return [base.x,base.y];
    if(viewMode==="radial"){ const cx=305,cy=210; if(idx===0)return[cx,cy]; const r=idx<4?100:180; const a=((idx-1)/Math.max(total-1,1))*Math.PI*2-Math.PI/2; return [cx+r*Math.cos(a),cy+r*Math.sin(a)]; }
    if(viewMode==="tree"){ const c=idx%5,row=Math.floor(idx/5); return [55+c*125,60+row*130]; }
    if(viewMode==="grid"){ const c=idx%5,row=Math.floor(idx/5); return [60+c*120,70+row*110]; }
    return [base.x,base.y];
  };
  const posMap={};
  filteredNodes.forEach((n,i)=>{ posMap[n.id]=getPos(n.id,i,filteredNodes.length); });

  const selectedNode=KG_NODES.find(n=>n.id===selected);
  const connectedEdges=selected?KG_EDGES.filter(e=>e.s===selected||e.t===selected):[];

  return (
    <div style={{height:"100%",display:"flex",overflow:"hidden"}}>
      {/* Graph */}
      <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
        {/* Toolbar */}
        <div style={{padding:"10px 16px",borderBottom:"1px solid #f1f5f9",display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",flexShrink:0,background:"#fff"}}>
          <span style={{fontSize:12,fontWeight:600,color:"#64748b",marginRight:4}}>布局</span>
          {[{k:"force",l:"力导向"},{k:"radial",l:"辐射"},{k:"tree",l:"层级"},{k:"grid",l:"网格"}].map(m=>(
            <button key={m.k} onClick={()=>setViewMode(m.k)} style={{padding:"4px 11px",borderRadius:7,border:"none",cursor:"pointer",fontSize:11.5,fontWeight:500,background:viewMode===m.k?"#4f46e5":"#f1f5f9",color:viewMode===m.k?"#fff":"#64748b",transition:"all .15s",fontFamily:"inherit"}}>{m.l}</button>
          ))}
          <div style={{width:1,height:20,background:"#e5e7eb",margin:"0 4px"}}/>
          <span style={{fontSize:12,fontWeight:600,color:"#64748b",marginRight:4}}>筛选</span>
          {["all","Model","Concept","Algorithm","Task"].map(f=>(
            <button key={f} onClick={()=>setFilter(f)} style={{padding:"4px 11px",borderRadius:7,border:"none",cursor:"pointer",fontSize:11.5,fontWeight:500,background:filter===f?(f==="all"?"#0f172a":TYPE_COLOR[f]||"#4f46e5"):"#f1f5f9",color:filter===f?"#fff":"#64748b",transition:"all .15s",fontFamily:"inherit"}}>{f==="all"?"全部":f}</button>
          ))}
          <div style={{marginLeft:"auto",fontSize:11.5,color:"#94a3b8"}}>{filteredNodes.length} 实体 · {filteredEdges.length} 关系</div>
        </div>
        {/* SVG */}
        <div style={{flex:1,overflow:"hidden",position:"relative"}}>
          <svg viewBox="0 0 640 460" style={{width:"100%",height:"100%"}}>
            <defs><marker id="kgarrow" markerWidth="7" markerHeight="5" refX="7" refY="2.5" orient="auto"><polygon points="0 0,7 2.5,0 5" fill="#cbd5e1"/></marker></defs>
            {filteredEdges.map((e,i)=>{
              const [x1,y1]=posMap[e.s]||[0,0],[x2,y2]=posMap[e.t]||[0,0];
              const mx=(x1+x2)/2,my=(y1+y2)/2,color=REL_COLOR[e.rel]||REL_COLOR.default;
              const act=hov===e.s||hov===e.t||selected===e.s||selected===e.t;
              return <g key={i}><line x1={x1} y1={y1} x2={x2} y2={y2} stroke={act?color:"#e2e8f0"} strokeWidth={act?2.5:1.5} strokeOpacity={act?1:0.5} markerEnd="url(#kgarrow)" style={{transition:"all .2s"}}/><text x={mx} y={my-5} textAnchor="middle" fontSize={9.5} fill={act?color:"#94a3b8"} fontWeight={act?"700":"400"} style={{transition:"all .2s"}}>{e.rel}</text></g>;
            })}
            {filteredNodes.map((n)=>{
              const [cx,cy]=posMap[n.id]||[300,200],color=TYPE_COLOR[n.type]||TYPE_COLOR.default;
              const r=n.imp==="high"?30:n.imp==="medium"?23:18;
              const act=hov===n.id||selected===n.id;
              return (
                <g key={n.id} onMouseEnter={()=>setHov(n.id)} onMouseLeave={()=>setHov(null)} onClick={()=>setSelected(s=>s===n.id?null:n.id)} style={{cursor:"pointer"}}>
                  {selected===n.id&&<circle cx={cx} cy={cy} r={r+10} fill={color} fillOpacity={0.12}/>}
                  <circle cx={cx} cy={cy} r={r+(act?4:0)} fill={color} fillOpacity={act?1:0.82} stroke={act?"#fff":color+"30"} strokeWidth={act?3:1} filter={act?`drop-shadow(0 4px 10px ${color}55)`:"none"} style={{transition:"all .2s"}}/>
                  <text x={cx} y={cy+1} textAnchor="middle" dominantBaseline="middle" fontSize={n.imp==="high"?10:9} fill="#fff" fontWeight="700" pointerEvents="none">{n.label.length>6?n.label.slice(0,5)+"…":n.label}</text>
                </g>
              );
            })}
          </svg>
          {/* Legend */}
          <div style={{position:"absolute",bottom:12,left:12,background:"rgba(255,255,255,.92)",border:"1px solid #e5e7eb",borderRadius:10,padding:"10px 14px",backdropFilter:"blur(4px)"}}>
            <div style={{fontSize:10.5,fontWeight:600,color:"#64748b",marginBottom:7,letterSpacing:"0.04em",textTransform:"uppercase"}}>实体类型</div>
            <div style={{display:"flex",flexDirection:"column",gap:5}}>
              {Object.entries(TYPE_COLOR).filter(([k])=>k!=="default").map(([t,c])=>(
                <div key={t} style={{display:"flex",alignItems:"center",gap:6}}><div style={{width:9,height:9,borderRadius:"50%",background:c}}/><span style={{fontSize:11,color:"#374151"}}>{t}</span></div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* Detail panel */}
      <div style={{width:240,borderLeft:"1px solid #eaecf0",background:"#fafbfc",display:"flex",flexDirection:"column",flexShrink:0}}>
        <div style={{padding:"14px 16px",borderBottom:"1px solid #eaecf0",background:"#fff"}}>
          <div style={{fontSize:13,fontWeight:600,color:"#1e2433"}}>实体详情</div>
        </div>
        {selectedNode ? (
          <div style={{padding:14,overflowY:"auto",flex:1}}>
            <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
              <div style={{width:44,height:44,borderRadius:12,background:TYPE_COLOR[selectedNode.type]||TYPE_COLOR.default,display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,fontWeight:700,color:"#fff"}}>{selectedNode.label.slice(0,2)}</div>
              <div><div style={{fontSize:14,fontWeight:600,color:"#1e2433"}}>{selectedNode.label}</div><div style={{fontSize:11,color:"#94a3b8"}}>{selectedNode.type}</div></div>
            </div>
            <div style={{fontSize:12.5,color:"#64748b",lineHeight:1.7,marginBottom:14}}>{selectedNode.desc}</div>
            <div style={{fontSize:11,fontWeight:600,color:"#94a3b8",letterSpacing:"0.05em",textTransform:"uppercase",marginBottom:8}}>关联关系 ({connectedEdges.length})</div>
            {connectedEdges.map((e,i)=>{
              const other=e.s===selected?e.t:e.s;
              const otherNode=KG_NODES.find(n=>n.id===other);
              const isOut=e.s===selected;
              return (
                <div key={i} style={{display:"flex",alignItems:"center",gap:7,padding:"7px 10px",borderRadius:8,background:"#fff",border:"1px solid #e5e7eb",marginBottom:6,fontSize:12}}>
                  <div style={{width:6,height:6,borderRadius:"50%",background:TYPE_COLOR[otherNode?.type]||TYPE_COLOR.default,flexShrink:0}}/>
                  <span style={{color:"#1e2433",fontWeight:500,flex:1}}>{otherNode?.label}</span>
                  <span style={{background:(REL_COLOR[e.rel]||REL_COLOR.default)+"18",color:REL_COLOR[e.rel]||REL_COLOR.default,padding:"1px 7px",borderRadius:99,fontSize:10.5,fontWeight:600,flexShrink:0}}>{isOut?"→":"←"}{e.rel}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",color:"#cbd5e1",gap:8,padding:20,textAlign:"center"}}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="32" height="32"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <span style={{fontSize:12}}>点击图谱中的节点</span>
            <span style={{fontSize:11}}>查看实体详情</span>
          </div>
        )}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   PAGE: OUTLINE
══════════════════════════════════════════════════════ */
function OutlinePage() {
  const [selectedDoc,setSelectedDoc]=useState(MOCK_DOCS[0]);
  const [selectedSec,setSelectedSec]=useState(null);
  return (
    <div style={{height:"100%",display:"flex",overflow:"hidden"}}>
      {/* Doc list */}
      <div style={{width:200,borderRight:"1px solid #eaecf0",padding:"12px 10px",overflowY:"auto",background:"#fafbfc",flexShrink:0}}>
        <div style={{fontSize:10.5,fontWeight:600,color:"#94a3b8",letterSpacing:"0.07em",textTransform:"uppercase",marginBottom:10,padding:"0 4px"}}>文档列表</div>
        {MOCK_DOCS.map(d=>(
          <div key={d.id} onClick={()=>setSelectedDoc(d)} style={{padding:"9px 10px",borderRadius:8,cursor:"pointer",fontSize:12.5,marginBottom:3,color:selectedDoc?.id===d.id?"#4f46e5":"#64748b",background:selectedDoc?.id===d.id?"#eef2ff":"transparent",fontWeight:selectedDoc?.id===d.id?500:400,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",transition:"all .12s"}} onMouseEnter={e=>{if(selectedDoc?.id!==d.id)e.currentTarget.style.background="#f8fafc";}} onMouseLeave={e=>{if(selectedDoc?.id!==d.id)e.currentTarget.style.background="transparent";}}>{d.name}</div>
        ))}
      </div>
      {/* Outline tree */}
      <div style={{width:220,borderRight:"1px solid #eaecf0",padding:"12px 10px",overflowY:"auto",flexShrink:0}}>
        <div style={{fontSize:10.5,fontWeight:600,color:"#94a3b8",letterSpacing:"0.07em",textTransform:"uppercase",marginBottom:10,padding:"0 4px"}}>目录结构</div>
        {OUTLINE_SECTIONS.map(s=>(
          <div key={s.id}>
            <div onClick={()=>setSelectedSec(s)} style={{padding:"9px 10px",borderRadius:8,cursor:"pointer",fontSize:12.5,fontWeight:500,color:selectedSec?.id===s.id?"#4f46e5":"#374151",background:selectedSec?.id===s.id?"#eef2ff":"transparent",marginBottom:2,transition:"all .12s"}} onMouseEnter={e=>{if(selectedSec?.id!==s.id)e.currentTarget.style.background="#f9fafb";}} onMouseLeave={e=>{if(selectedSec?.id!==s.id)e.currentTarget.style.background="transparent";}}>{s.title}</div>
            {s.sub.map(sub=>(
              <div key={sub} style={{padding:"7px 10px 7px 22px",fontSize:12,color:"#9ca3af",cursor:"pointer",borderRadius:8,transition:"all .12s"}} onMouseEnter={e=>{e.currentTarget.style.background="#f9fafb";e.currentTarget.style.color="#374151";}} onMouseLeave={e=>{e.currentTarget.style.background="transparent";e.currentTarget.style.color="#9ca3af";}}>{sub}</div>
            ))}
          </div>
        ))}
      </div>
      {/* Content */}
      <div style={{flex:1,overflowY:"auto",padding:28}}>
        {selectedDoc&&<div style={{fontSize:12,color:"#94a3b8",marginBottom:20,display:"flex",alignItems:"center",gap:8}}><span style={{background:"#eef2ff",color:"#4f46e5",padding:"2px 10px",borderRadius:99,fontWeight:500,fontSize:11.5}}>📄 {selectedDoc.name}</span>{selectedSec&&<><span>›</span><span>{selectedSec.title}</span></>}</div>}
        {selectedSec ? (
          <div>
            <div style={{fontFamily:"'Noto Serif SC',serif",fontSize:20,fontWeight:600,color:"#1e2433",marginBottom:20,lineHeight:1.4}}>{selectedSec.title}</div>
            <div style={{fontSize:14,color:"#4b5563",lineHeight:1.9,marginBottom:18}}>本章节详细介绍了知识图谱的核心概念与构建方法。知识图谱（Knowledge Graph）是一种以图结构表示知识的方式，节点代表实体，边代表关系。它最早由 Google 于 2012 年提出，用于增强搜索引擎的语义理解能力。</div>
            <div style={{background:"#f8fafc",border:"1px solid #eaecf0",borderLeft:"4px solid #6366f1",borderRadius:"0 8px 8px 0",padding:"14px 18px",marginBottom:18}}>
              <div style={{fontSize:12.5,color:"#374151",lineHeight:1.85}}>知识图谱的形式化定义：G = (E, R, T)，其中 E 为实体集合，R 为关系集合，T ⊆ E × R × E 为三元组集合。</div>
            </div>
            <div style={{fontSize:14,color:"#4b5563",lineHeight:1.9}}>知识图谱通常以三元组（Subject, Predicate, Object）的形式存储知识，例如（北京, 是首都of, 中国）。这种表示方式既便于计算机处理，又接近人类自然语言的表达习惯，因而被广泛应用于搜索引擎、推荐系统和智能问答等领域。</div>
          </div>
        ) : (
          <div style={{height:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",color:"#c4cdd6",gap:10}}>
            <div style={{fontSize:40}}>📋</div>
            <div style={{fontSize:14}}>从左侧选择章节</div>
            <div style={{fontSize:12}}>查看文档内容</div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   PAGE: CHAT
══════════════════════════════════════════════════════ */
function ChatPage({ user, chats, activeChat, setActiveChat, onNewChat, onRename, onDelete }) {
  const [messages,setMessages]=useState(MOCK_MESSAGES);
  const [input,setInput]=useState("");
  const [loading,setLoading]=useState(false);
  const [selectedMsg,setSelectedMsg]=useState(MOCK_MESSAGES[1]);
  const [activeRef,setActiveRef]=useState(null);
  const [rightTab,setRightTab]=useState("refs");
  const bottomRef=useRef();
  useEffect(()=>{ bottomRef.current?.scrollIntoView({behavior:"smooth"}); },[messages]);

  const handleRefClick=(n)=>{ setActiveRef(p=>p===n?null:n); setRightTab("refs"); };

  const handleSend=()=>{
    if(!input.trim()||loading)return;
    const um={id:Date.now(),role:"user",content:input,time:new Date().toLocaleTimeString("zh",{hour:"2-digit",minute:"2-digit"})};
    setMessages(m=>[...m,um]); setInput(""); setLoading(true);
    setTimeout(()=>{
      const am={id:Date.now()+1,role:"assistant",content:"这是一个演示回复[1]。在实际系统中，这里会返回基于知识图谱的智能答案，包含引用标记[2]和完整的溯源信息。",time:new Date().toLocaleTimeString("zh",{hour:"2-digit",minute:"2-digit"}),refs:[{idx:1,doc:"示例文档.pdf",section:"第1章",page:1,score:0.9,text:"这是引用的原文内容示例，展示了溯源卡片的展开效果。"},{idx:2,doc:"示例文档.pdf",section:"第2章",page:10,score:0.85,text:"这是第二个引用的原文内容。"}],graph:null};
      setMessages(m=>[...m,am]); setSelectedMsg(am); setLoading(false);
    },1400);
  };

  const activeRefs=selectedMsg?.refs||[];
  const activeGraph=selectedMsg?.graph||null;

  return (
    <div style={{display:"flex",height:"100%",overflow:"hidden"}}>
      {/* ── Messages ── */}
      <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden",borderRight:"1px solid #eaecf0"}}>
        {/* header */}
        <div style={{height:50,padding:"0 20px",borderBottom:"1px solid #f1f5f9",display:"flex",alignItems:"center",justifyContent:"space-between",flexShrink:0,background:"#fff"}}>
          <div style={{fontSize:13.5,fontWeight:600,color:"#1e2433",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",maxWidth:360}}>{activeChat?.title||"选择对话"}</div>
          <div style={{display:"flex",gap:5}}>
            {["🔍","⭐"].map((ic,i)=>(
              <button key={i} style={{width:28,height:28,borderRadius:7,border:"1px solid #e5e7eb",background:"none",cursor:"pointer",fontSize:13,display:"flex",alignItems:"center",justifyContent:"center",transition:"all .15s"}} onMouseEnter={e=>e.currentTarget.style.background="#f8fafc"} onMouseLeave={e=>e.currentTarget.style.background="none"}>{ic}</button>
            ))}
          </div>
        </div>
        {/* messages */}
        <div style={{flex:1,overflowY:"auto",padding:"20px 22px"}}>
          {messages.map((msg,i)=>(
            <div key={msg.id} style={{marginBottom:18,animation:"msgIn .3s ease both",animationDelay:`${i*.04}s`}}>
              {msg.role==="user"?(
                <div style={{display:"flex",gap:10,flexDirection:"row-reverse",alignItems:"flex-start"}}>
                  <Avt src={user.avatar} name={user.name} size={30} fs={12}/>
                  <div>
                    <div style={{display:"flex",justifyContent:"flex-end",gap:6,marginBottom:4,alignItems:"center"}}><span style={{fontSize:10.5,color:"#94a3b8"}}>{msg.time}</span><span style={{fontSize:12,fontWeight:600,color:"#4f46e5"}}>您</span></div>
                    <div style={{maxWidth:480,padding:"11px 15px",borderRadius:"14px 4px 14px 14px",background:"linear-gradient(135deg,#4f46e5,#6d28d9)",color:"#fff",fontSize:13.5,lineHeight:1.72,boxShadow:"0 4px 14px rgba(79,70,229,.25)"}}>{msg.content}</div>
                  </div>
                </div>
              ):(
                <div style={{display:"flex",gap:10,alignItems:"flex-start"}}>
                  <div style={{width:30,height:30,borderRadius:"50%",background:"linear-gradient(135deg,#10b981,#059669)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,flexShrink:0}}>🤖</div>
                  <div style={{flex:1,maxWidth:580}}>
                    <div style={{display:"flex",gap:7,marginBottom:4,alignItems:"center"}}>
                      <span style={{fontSize:12,fontWeight:600,color:"#1e2433"}}>助手</span>
                      <span style={{fontSize:10.5,color:"#94a3b8"}}>{msg.time}</span>
                      {msg.refs&&<span style={{fontSize:10,color:"#6366f1",background:"#eef2ff",padding:"1px 6px",borderRadius:99,fontWeight:500}}>{msg.refs.length} 引用</span>}
                    </div>
                    <div onClick={()=>{setSelectedMsg(msg);setActiveRef(null);}} style={{padding:"12px 15px",borderRadius:"4px 14px 14px 14px",background:selectedMsg?.id===msg.id?"#faf5ff":"#f8fafc",border:`1.5px solid ${selectedMsg?.id===msg.id?"#c4b5fd":"#e5e7eb"}`,cursor:"pointer",transition:"all .2s",boxShadow:selectedMsg?.id===msg.id?"0 2px 12px rgba(139,92,246,.12)":"0 1px 3px rgba(0,0,0,.04)"}}>
                      <MsgContent content={msg.content} refs={msg.refs} activeRef={selectedMsg?.id===msg.id?activeRef:null} onRefClick={handleRefClick}/>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
          {loading&&(
            <div style={{display:"flex",gap:10,alignItems:"flex-start"}}>
              <div style={{width:30,height:30,borderRadius:"50%",background:"linear-gradient(135deg,#10b981,#059669)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14}}>🤖</div>
              <div style={{padding:"13px 17px",borderRadius:"4px 14px 14px 14px",background:"#f8fafc",border:"1.5px solid #e5e7eb",display:"flex",gap:5,alignItems:"center"}}>
                {[0,1,2].map(i=><div key={i} style={{width:7,height:7,borderRadius:"50%",background:"#a5b4fc",animation:`bounce .9s ${i*.18}s infinite`}}/>)}
              </div>
            </div>
          )}
          <div ref={bottomRef}/>
        </div>
        {/* input */}
        <div style={{padding:"10px 18px 14px",borderTop:"1px solid #f1f5f9",flexShrink:0}}>
          <div style={{display:"flex",gap:9,alignItems:"flex-end",background:"#f8fafc",borderRadius:12,border:"1.5px solid #e5e7eb",padding:"9px 11px",transition:"border-color .15s"}} onFocusCapture={e=>e.currentTarget.style.borderColor="#a5b4fc"} onBlurCapture={e=>e.currentTarget.style.borderColor="#e5e7eb"}>
            <textarea value={input} onChange={e=>setInput(e.target.value)} rows={2} placeholder="输入问题，按 Enter 发送…" onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();handleSend();}}} style={{flex:1,border:"none",background:"transparent",resize:"none",outline:"none",fontSize:13.5,color:"#1e2433",fontFamily:"inherit",lineHeight:1.65}}/>
            <button onClick={handleSend} disabled={!input.trim()||loading} style={{width:34,height:34,borderRadius:8,border:"none",cursor:input.trim()&&!loading?"pointer":"default",background:input.trim()&&!loading?"#4f46e5":"#e5e7eb",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,transition:"all .15s",boxShadow:input.trim()&&!loading?"0 3px 10px rgba(79,70,229,.35)":"none"}}>
              <svg viewBox="0 0 24 24" fill="none" stroke={input.trim()&&!loading?"#fff":"#94a3b8"} strokeWidth="2.5" strokeLinecap="round" width="14" height="14"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
            </button>
          </div>
          <div style={{fontSize:10.5,color:"#c4cdd6",marginTop:5,textAlign:"center"}}>Enter 发送 · Shift+Enter 换行 · 点击回答查看溯源</div>
        </div>
      </div>

      {/* ── Right panel ── */}
      <div style={{width:320,display:"flex",flexDirection:"column",background:"#fafbfc",flexShrink:0}}>
        {/* Tab */}
        <div style={{display:"flex",borderBottom:"1px solid #eaecf0",background:"#fff",flexShrink:0}}>
          {[{k:"refs",l:"📄 原文溯源"},{k:"graph",l:"🕸 局部图谱"}].map(t=>(
            <button key={t.k} onClick={()=>setRightTab(t.k)} style={{flex:1,padding:"12px 0",fontSize:12,fontWeight:rightTab===t.k?600:400,color:rightTab===t.k?"#4f46e5":"#64748b",border:"none",background:"none",cursor:"pointer",borderBottom:`2.5px solid ${rightTab===t.k?"#4f46e5":"transparent"}`,transition:"all .15s",fontFamily:"inherit"}}>{t.l}</button>
          ))}
        </div>
        {/* Context bar */}
        {selectedMsg?.role==="assistant"&&(
          <div style={{padding:"8px 12px",background:"#f5f3ff",borderBottom:"1px solid #ede9fe",fontSize:11,color:"#7c3aed",display:"flex",alignItems:"center",gap:6,flexShrink:0}}>
            <div style={{width:5,height:5,borderRadius:"50%",background:"#7c3aed"}}/>
            已选回答 · {activeRefs.length} 个来源
            {activeRef&&<span style={{marginLeft:"auto",background:"#ede9fe",padding:"1px 7px",borderRadius:99,fontWeight:600,fontSize:10.5}}>引用[{activeRef}]高亮</span>}
          </div>
        )}
        {rightTab==="refs"&&(
          <div style={{flex:1,overflowY:"auto",padding:"10px 10px"}}>
            {activeRefs.length===0?(
              <div style={{height:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:8,color:"#c4cdd6",paddingTop:40}}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="32" height="32"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                <div style={{fontSize:12}}>点击助手回答</div><div style={{fontSize:11}}>查看原文溯源</div>
              </div>
            ):(
              <>
                <div style={{fontSize:10.5,color:"#94a3b8",marginBottom:8,fontWeight:500}}>点击 [n] 高亮对应原文卡片</div>
                {activeRefs.map(r=><SourceCard key={r.idx} r={r} active={activeRef===r.idx} onActivate={()=>setActiveRef(r.idx)}/>)}
              </>
            )}
          </div>
        )}
        {rightTab==="graph"&&(
          <div style={{flex:1,overflow:"hidden",display:"flex",flexDirection:"column"}}>
            <LocalGraph graph={activeGraph}/>
            {!activeGraph&&(
              <div style={{padding:"0 12px 14px"}}>
                <div style={{background:"#f8fafc",borderRadius:10,padding:"11px 13px",fontSize:12,color:"#64748b",lineHeight:1.65,border:"1px solid #e5e7eb"}}>💡 点击带有图谱的回答，即可查看该回答涉及的局部知识图谱，支持力导向、辐射、层级三种布局。</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════
   ROOT APP
══════════════════════════════════════════════════════ */
export default function App() {
  const [tab,setTab]=useState("chat");
  const [chats,setChats]=useState(MOCK_CHATS);
  const [activeChat,setActiveChat]=useState(MOCK_CHATS[0]);
  const [editOpen,setEditOpen]=useState(false);
  const [user,setUser]=useState(MOCK_USER);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Noto+Serif+SC:wght@500;600&family=Outfit:wght@300;400;500;600&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        body{font-family:'Outfit',sans-serif;background:#f1f5f9;}
        ::-webkit-scrollbar{width:4px;height:4px;}
        ::-webkit-scrollbar-track{background:transparent;}
        ::-webkit-scrollbar-thumb{background:#e2e8f0;border-radius:99px;}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes slideUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:translateY(0)}}
        @keyframes msgIn{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
        @keyframes bounce{0%,80%,100%{transform:scale(0.6);opacity:.4}40%{transform:scale(1);opacity:1}}
        @keyframes pageIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
      `}</style>

      <div style={{display:"flex",height:"100vh",overflow:"hidden"}}>

        {/* ════ SIDEBAR ════ */}
        <aside style={{width:224,background:"#fff",borderRight:"1px solid #eaecf0",display:"flex",flexDirection:"column",flexShrink:0}}>
          {/* Logo */}
          <div style={{padding:"16px",borderBottom:"1px solid #f1f5f9",display:"flex",alignItems:"center",gap:10}}>
            <div style={{width:34,height:34,borderRadius:9,background:"linear-gradient(140deg,#1e1b4b,#312e81,#4f46e5)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
              <svg viewBox="0 0 28 28" fill="none" width="20" height="20">
                <circle cx="14" cy="6" r="3" fill="#a5b4fc"/><circle cx="6" cy="21" r="3" fill="#6ee7b7"/><circle cx="22" cy="21" r="3" fill="#60a5fa"/>
                <line x1="14" y1="9" x2="6" y2="18" stroke="#c7d2fe" strokeWidth="1.5"/><line x1="14" y1="9" x2="22" y2="18" stroke="#c7d2fe" strokeWidth="1.5"/><line x1="6" y1="21" x2="22" y2="21" stroke="#c7d2fe" strokeWidth="1.5"/>
              </svg>
            </div>
            <div>
              <div style={{fontFamily:"'Noto Serif SC',serif",fontSize:11,fontWeight:600,color:"#1e2433",lineHeight:1.3}}>知识图谱问答助手</div>
              <div style={{fontSize:9.5,color:"#94a3b8",marginTop:2,letterSpacing:"0.05em"}}>KG · Intelligent Q&A</div>
            </div>
          </div>

          {/* Nav items */}
          <nav style={{padding:"10px 10px 0"}}>
            {NAV_ITEMS.map(({key,label,emoji})=>(
              <div key={key} onClick={()=>setTab(key)} style={{display:"flex",alignItems:"center",gap:9,padding:"9px 12px",borderRadius:10,cursor:"pointer",fontSize:13,fontWeight:tab===key?500:400,color:tab===key?"#4f46e5":"#6b7280",background:tab===key?"#eef2ff":"transparent",transition:"all .15s",marginBottom:2,userSelect:"none"}} onMouseEnter={e=>{if(tab!==key)e.currentTarget.style.background="#f9fafb";}} onMouseLeave={e=>{if(tab!==key)e.currentTarget.style.background="transparent";}}>
                <span style={{fontSize:14,lineHeight:1,flexShrink:0}}>{emoji}</span>
                <span>{label}</span>
                {tab===key&&<div style={{marginLeft:"auto",width:6,height:6,borderRadius:"50%",background:"#4f46e5"}}/>}
              </div>
            ))}
          </nav>

          {/* Chat history — only when on chat tab */}
          {tab==="chat"&&(
            <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden",marginTop:12}}>
              <div style={{padding:"0 10px 6px",display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                <span style={{fontSize:10,fontWeight:600,color:"#c4cdd6",letterSpacing:"0.07em",textTransform:"uppercase"}}>对话历史</span>
                <button onClick={()=>{ const nc={id:Date.now(),title:"新对话",time:"刚刚"}; setChats(p=>[nc,...p]); setActiveChat(nc); }} style={{width:22,height:22,borderRadius:6,border:"1.5px solid #e5e7eb",background:"#fafafa",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,color:"#9ca3af",transition:"all .15s"}} onMouseEnter={e=>{e.currentTarget.style.background="#eef2ff";e.currentTarget.style.color="#4f46e5";e.currentTarget.style.borderColor="#c7d2fe";}} onMouseLeave={e=>{e.currentTarget.style.background="#fafafa";e.currentTarget.style.color="#9ca3af";e.currentTarget.style.borderColor="#e5e7eb";}}>+</button>
              </div>
              <div style={{flex:1,overflowY:"auto",padding:"0 10px"}}>
                {chats.map(c=>(
                  <ChatItem key={c.id} chat={c} active={activeChat?.id===c.id} onSelect={setActiveChat} onRename={(id,t)=>setChats(p=>p.map(ch=>ch.id===id?{...ch,title:t}:ch))} onDelete={id=>{setChats(p=>p.filter(ch=>ch.id!==id));if(activeChat?.id===id)setActiveChat(chats[0]);}}/>
                ))}
              </div>
            </div>
          )}
          {tab!=="chat"&&<div style={{flex:1}}/>}

          {/* User panel */}
          <UserPanel user={user} onEdit={()=>setEditOpen(true)}/>
        </aside>

        {/* ════ MAIN ════ */}
        <div style={{flex:1,display:"flex",flexDirection:"column",overflow:"hidden"}}>
          {/* Topbar */}
          <div style={{height:52,background:"#fff",borderBottom:"1px solid #eaecf0",display:"flex",alignItems:"center",justifyContent:"space-between",padding:"0 24px",flexShrink:0}}>
            <div>
              <span style={{fontSize:15,fontWeight:600,color:"#1e2433"}}>{PAGE_META[tab].title}</span>
              <span style={{fontSize:12,color:"#94a3b8",marginLeft:10}}>{PAGE_META[tab].sub}</span>
            </div>
            {/* Breadcrumb tabs */}
            <div style={{display:"flex",gap:2}}>
              {NAV_ITEMS.map(({key,label,emoji})=>(
                <button key={key} onClick={()=>setTab(key)} style={{padding:"5px 12px",borderRadius:8,border:"none",background:tab===key?"#eef2ff":"transparent",color:tab===key?"#4f46e5":"#9ca3af",fontSize:12,fontWeight:tab===key?500:400,cursor:"pointer",fontFamily:"inherit",transition:"all .15s"}} onMouseEnter={e=>{if(tab!==key)e.currentTarget.style.background="#f8fafc";}} onMouseLeave={e=>{if(tab!==key)e.currentTarget.style.background="transparent";}}>{emoji} {label}</button>
              ))}
            </div>
          </div>

          {/* Page content */}
          <div style={{flex:1,overflow:"hidden",display:"flex",flexDirection:"column"}}>
            <div key={tab} style={{flex:1,overflow:"hidden",background:"#fff",display:"flex",flexDirection:"column",animation:"pageIn .25s ease"}}>
              {tab==="chat"      && <ChatPage user={user} chats={chats} activeChat={activeChat} setActiveChat={setActiveChat} onNewChat={()=>{}} onRename={(id,t)=>setChats(p=>p.map(ch=>ch.id===id?{...ch,title:t}:ch))} onDelete={id=>{setChats(p=>p.filter(ch=>ch.id!==id));}}/>}
              {tab==="documents" && <div style={{flex:1,overflow:"hidden",background:"#fff"}}><DocsPage/></div>}
              {tab==="knowledge" && <div style={{flex:1,overflow:"hidden",background:"#fff",display:"flex",flexDirection:"column"}}><KGPage/></div>}
              {tab==="outline"   && <div style={{flex:1,overflow:"hidden",background:"#fff",display:"flex",flexDirection:"column"}}><OutlinePage/></div>}
            </div>
          </div>
        </div>
      </div>

      {editOpen&&<EditModal user={user} onSave={u=>{setUser(u);}} onClose={()=>setEditOpen(false)}/>}
    </>
  );
}
