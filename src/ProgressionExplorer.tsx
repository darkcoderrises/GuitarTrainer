import { useEffect, useMemo, useRef, useState } from 'react'
import { ChordDiagram } from './Controls'
import { appendGraphNodes, graphCardHeight, graphCardWidth, graphPath, layoutProgressionGraph, progressionSignature, type ProgressionNode } from './progressionGraph'
import { explorationFilter, pickProgressionBranches, progressionFlowOptions, progressionVariations } from './progressionVariations'
import { stringGroupLabel } from './progressionVoicings'
import type { SavedBar, SavedProgression } from './savedProgressions'

type Props={
  source:SavedProgression;tuning:number[];frets:number;activeBar?:number;playing:boolean
  onPreview:(bar:SavedBar,index:number)=>void;onPlay:(bars:SavedBar[],restart?:boolean)=>void
  onSave:(bars:SavedBar[])=>void;onClose:()=>void
}

const branchIcons:Record<ProgressionNode['kind'],string>={Original:'●','Add chord':'+','Remove chord':'−','Change color':'♯',Revoice:'↕','Chord edit':'♪'}
const title=(bar:SavedBar)=>bar.root+bar.type.suffix

export function ProgressionExplorer({source,tuning,frets,activeBar,playing,onPreview,onPlay,onSave,onClose}:Props) {
  const dialog=useRef<HTMLDialogElement>(null)
  const viewport=useRef<HTMLDivElement>(null)
  const [tree,setTree]=useState<ProgressionNode>(()=>({id:'root',kind:'Original',detail:source.name,bars:source.bars}))
  const [selectedId,setSelectedId]=useState('root')
  const [saved,setSaved]=useState(false)
  const path=useMemo(()=>graphPath(tree,selectedId),[tree,selectedId])
  const current=path.at(-1)??tree
  const bars=current.bars
  const filter=useMemo(()=>explorationFilter(source.bars,source.filter),[source])
  const edits=useMemo(()=>progressionVariations(bars,tuning,frets,source.root,filter),[bars,tuning,frets,source.root,filter])
  const pool=useMemo(()=>progressionFlowOptions(bars,tuning,frets,source.root,edits,filter),[bars,tuning,frets,source.root,edits,filter])
  const layout=useMemo(()=>layoutProgressionGraph(tree),[tree])
  const currentPoint=layout.points.find(point=>point.node.id===current.id)
  const firstChildPoint=layout.points.find(point=>point.node.id===current.children?.[0]?.id)

  useEffect(()=>{
    const modal=dialog.current
    if(modal&&!modal.open)modal.showModal()
    return ()=>modal?.close()
  },[])
  useEffect(()=>{
    if(current.children!==undefined)return
    const choices=pickProgressionBranches(pool).map(branch=>({...branch,id:crypto.randomUUID()}))
    setTree(previous=>appendGraphNodes(previous,current.id,choices))
  },[current.id,current.children,pool])
  useEffect(()=>{
    const area=viewport.current
    if(!area||!currentPoint)return
    area.scrollLeft=Math.max(0,currentPoint.x+graphCardWidth/2-area.clientWidth/2)
    const bottom=(firstChildPoint?.y??currentPoint.y)+graphCardHeight
    if(currentPoint.y<area.scrollTop)area.scrollTop=Math.max(0,currentPoint.y-12)
    else if(bottom>area.scrollTop+area.clientHeight)
      area.scrollTop=Math.max(0,Math.min(currentPoint.y-12,bottom-area.clientHeight+12))
  },[currentPoint?.x,currentPoint?.y,firstChildPoint?.y])

  const select=(node:ProgressionNode)=>{
    setSelectedId(node.id);setSaved(false)
    onPlay(node.bars,true)
  }
  const shuffle=()=>{
    const previouslyShown=new Set(current.children?.map(node=>progressionSignature(node.bars)))
    const fresh=pool.filter(branch=>!previouslyShown.has(progressionSignature(branch.bars)))
    const choices=pickProgressionBranches(fresh).map(branch=>({...branch,id:crypto.randomUUID()}))
    setTree(previous=>appendGraphNodes(previous,current.id,choices))
  }
  const editChord=(index:number,branch:number)=>{
    const option=edits[index][branch]
    if(!option){onPreview(bars[index],index);return}
    const detail='Bar '+(index+1)+' · '+title(bars[index])+' → '+title(option.bar)
    const updated=bars.map((bar,i)=>i===index?option.bar:bar)
    const signature=progressionSignature(updated)
    const existing=current.children?.find(node=>progressionSignature(node.bars)===signature)
    const node:ProgressionNode=existing??{id:crypto.randomUUID(),kind:'Chord edit',detail,bars:updated}
    if(!existing)setTree(previous=>appendGraphNodes(previous,current.id,[node]))
    setSelectedId(node.id);setSaved(false)
    onPreview(option.bar,index)
  }
  const canShuffle=pool.some(branch=>!current.children?.some(node=>progressionSignature(node.bars)===progressionSignature(branch.bars)))
  return <dialog ref={dialog} className="progression-explorer" aria-labelledby="progression-explorer-title" onCancel={e=>{e.preventDefault();onClose()}}>
    <header className="explorer-header">
      <div><h2 id="progression-explorer-title">Explore progression</h2><p>{source.name} · {source.root}{filter.strings?' · strings '+stringGroupLabel(filter.strings):''}</p></div>
      <button onClick={onClose}>Close</button>
    </header>
    <div className="explorer-flow-heading">
      <nav className="flow-trail" aria-label="Variation path">
        {path.map(node=><button key={node.id} aria-current={node.id===current.id?'step':undefined} onClick={()=>select(node)}>{node.kind}</button>)}
      </nav>
      <button disabled={!canShuffle} onClick={shuffle}>Shuffle branches</button>
    </div>
    <p className="explorer-instruction">Choose any node to hear that progression. New paths grow below it, and earlier branches stay on the map.</p>
    <div ref={viewport} className="flow-map" role="group" aria-label="Progression variation graph" tabIndex={0}>
      <div className="flow-canvas" style={{width:layout.width,height:layout.height}}>
        <svg className="flow-links" viewBox={'0 0 '+layout.width+' '+layout.height} aria-hidden="true">
          {layout.links.map(({from,to})=>{
            const x=from.x+graphCardWidth/2,y=from.y+graphCardHeight
            const endX=to.x+graphCardWidth/2,endY=to.y,mid=(y+endY)/2
            return <path key={to.node.id} data-active={path.some(node=>node.id===to.node.id)} d={'M '+x+' '+y+' C '+x+' '+mid+', '+endX+' '+mid+', '+endX+' '+endY}/>
          })}
        </svg>
        {layout.points.map(({node,x,y,depth})=><button className="flow-branch" key={node.id} data-kind={node.kind}
          data-node={node.id} data-depth={depth} aria-pressed={current.id===node.id}
          style={{left:x,top:y,width:graphCardWidth,height:graphCardHeight}} onClick={()=>select(node)}>
          <span className="flow-branch-title"><span aria-hidden="true">{branchIcons[node.kind]}</span>{node.kind}</span>
          <strong>{node.detail}</strong>
          <span className="flow-chord-names">{node.bars.slice(0,6).map(title).join(' · ')}{node.bars.length>6?' · +'+(node.bars.length-6):''}</span>
        </button>)}
      </div>
    </div>
    <div className="flow-current-preview">
      <div><strong>{current.kind==='Original'?'Original progression':current.detail}</strong><span>{bars.length} {bars.length===1?'chord':'chords'}</span></div>
      <div className="progression-mini-chords" aria-label="Current variation chord diagrams">
        {bars.map((bar,index)=><button className="mini-chord-cell" data-active={activeBar===index} key={index} onClick={()=>onPreview(bar,index)}>
          <ChordDiagram label={title(bar)} notes={bar.notes}/>
        </button>)}
      </div>
    </div>
    <details className="explorer-individual">
      <summary>Explore individual chords</summary>
      <p className="explorer-instruction">Tap an option to audition it and create a branch with that chord changed.</p>
      <div className="variation-graph" role="group" aria-label="Chord variation graph" tabIndex={0}>
        {bars.map((bar,index)=><section className="variation-bar" key={index} aria-label={'Bar '+(index+1)} data-playing={playing&&activeBar===index}>
          <span className="caption">Bar {index+1}</span>
          <button className="variation-node original-node" aria-label={'Bar '+(index+1)+' current '+title(bar)} onClick={()=>editChord(index,-1)}>
            <ChordDiagram label={title(bar)} notes={bar.notes}/>
          </button>
          <div className="variation-branches">
            {edits[index].map((branch,i)=><button key={i} className="variation-node branch-node"
              aria-label={'Bar '+(index+1)+' '+branch.kind+' · '+title(branch.bar)+' · '+branch.detail} onClick={()=>editChord(index,i)}>
              <span className="branch-kind">{branch.kind}</span>
              <ChordDiagram label={title(branch.bar)} notes={branch.bar.notes}/>
              <span className="branch-detail">{branch.detail}</span>
            </button>)}
          </div>
        </section>)}
      </div>
    </details>
    <footer className="explorer-transport">
      <button className="accent" onClick={()=>onPlay(bars)} disabled={!playing&&!bars.some(bar=>bar.notes.length)}>{playing?'Stop variation':'Play variation'}</button>
      <button disabled={current.id==='root'} onClick={()=>{onSave(bars);setSaved(true)}}>Save variation</button>
      <span role="status">{saved?'Saved to your progression cards':''}</span>
    </footer>
  </dialog>
}
