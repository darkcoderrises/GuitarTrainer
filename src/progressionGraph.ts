import type { FlowBranch } from './progressionVariations'
import { voicingKey } from './progressionVoicings'
import type { SavedBar } from './savedProgressions'

export type ProgressionNode={
  id:string
  kind:FlowBranch['kind']|'Original'|'Chord edit'
  detail:string
  bars:SavedBar[]
  children?:ProgressionNode[]
}

export const progressionSignature=(bars:SavedBar[])=>bars.map(bar=>bar.pitch+':'+bar.type.label+':'+voicingKey(bar.notes)).join('|')

export const graphCardWidth=166
export const graphCardHeight=91
const columnWidth=graphCardWidth+20
const rowHeight=graphCardHeight+47
const padding=12

export function graphPath(node:ProgressionNode,id:string):ProgressionNode[] {
  if(node.id===id)return [node]
  for(const child of node.children??[]){
    const path=graphPath(child,id)
    if(path.length)return [node,...path]
  }
  return []
}

export function appendGraphNodes(node:ProgressionNode,parentId:string,children:ProgressionNode[]):ProgressionNode {
  if(node.id===parentId){
    const existing=new Set(node.children?.map(item=>progressionSignature(item.bars)))
    const additions=children.filter(item=>{
      const key=progressionSignature(item.bars)
      if(existing.has(key))return false
      existing.add(key)
      return true
    })
    return {...node,children:[...(node.children??[]),...additions]}
  }
  if(!node.children)return node
  const updated=node.children.map(child=>appendGraphNodes(child,parentId,children))
  return updated.some((child,i)=>child!==node.children![i])?{...node,children:updated}:node
}

type Point={node:ProgressionNode;x:number;y:number;depth:number}

export function layoutProgressionGraph(root:ProgressionNode) {
  const points:Point[]=[]
  const links:{from:Point;to:Point}[]=[]
  let leaves=0
  let deepest=0
  function place(node:ProgressionNode,depth:number):Point {
    const children=(node.children??[]).map(child=>place(child,depth+1))
    const x=children.length?(children[0].x+children.at(-1)!.x)/2:padding+leaves++*columnWidth
    const point={node,x,y:padding+depth*rowHeight,depth}
    deepest=Math.max(deepest,depth)
    points.push(point)
    for(const to of children)links.push({from:point,to})
    return point
  }
  place(root,0)
  return {
    points:points.sort((a,b)=>a.depth-b.depth||a.x-b.x),links,width:padding*2+leaves*columnWidth-20,
    height:padding*2+deepest*rowHeight+graphCardHeight,
  }
}
