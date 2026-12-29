import React,{act} from 'react';
import {createRoot} from 'react-dom/client';
import {Simulate} from 'react-dom/test-utils';
import {describe,it,expect} from 'vitest';
import {TextElement} from '../TextElement';
import {createTextElement} from '../../../lib/canvasUtils';
Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});
describe('US-EDIT-034 tracking and text anchors',()=>{
  it('renders gradient content with matching solid decoration fallback and editable source',()=>{
    const element={...createTextElement(),content:'Gradient title',underline:true,paints:{color:{type:'linear' as const,angle:0 as const,stops:[{color:'#ff0000',opacity:.5},{color:'#0000ff',opacity:1}]}}};
    const node=document.createElement('div');document.body.append(node);const root=createRoot(node);
    try{
      act(()=>root.render(<TextElement element={element} isSelected onSelect={()=>{}}/>));
      const text=Array.from(node.querySelectorAll('div')).find(n=>n.style.backgroundClip==='text')!;
      expect(text.style.backgroundImage).toContain('linear-gradient(to right');
      expect((text.querySelector('div') as HTMLDivElement).style.textDecorationColor).toBe('rgba(255, 0, 0, 0.5)');
      act(()=>Simulate.doubleClick(node.querySelector('[data-element-id]')!));
      expect(node.querySelector('textarea')!.value).toBe('Gradient title');
      expect(node.querySelector('textarea')!.style.color).toBe('rgba(255, 0, 0, 0.5)');
    }finally{act(()=>root.unmount());node.remove();}
  });
  it.each([['start','flex-start'],['middle','safe center'],['end','safe flex-end']] as const)('renders %s anchor inside fixed dimensions',(textAnchor,justify)=>{
    const element={...createTextElement(),content:'hello WORLD',fontSize:20,letterSpacing:100,textAnchor,textTransform:'capitalize' as const};
    const node=document.createElement('div');document.body.append(node);const root=createRoot(node);
    try{
      act(()=>root.render(<TextElement element={element} isSelected={false} onSelect={()=>{}}/>));
      const text=Array.from(node.querySelectorAll('div')).find(n=>n.textContent==='Hello World'&&n.style.letterSpacing)!;
      expect(text.style.letterSpacing).toBe('2px');
      expect(text.parentElement!.style.justifyContent).toBe(justify);
      expect(element.content).toBe('hello WORLD');
      expect(node.querySelector('[data-element-id]')!.getAttribute('style')).toContain('height:');
    }finally{act(()=>root.unmount());node.remove();}
  });
  it('retains raw editable content while applying tracking and anchor',()=>{
    const element={...createTextElement(),content:'hello WORLD',fontSize:20,letterSpacing:100,textAnchor:'end' as const,textTransform:'capitalize' as const};
    const node=document.createElement('div');document.body.append(node);const root=createRoot(node);
    try{
      act(()=>root.render(<TextElement element={element} isSelected onSelect={()=>{}}/>));
      act(()=>Simulate.doubleClick(node.querySelector('[data-element-id]')!));
      expect(node.querySelector('textarea')!.value).toBe('hello WORLD');
      expect(node.querySelector('textarea')!.style.letterSpacing).toBe('2px');
      expect(node.querySelector('textarea')!.parentElement!.style.justifyContent).toBe('safe flex-end');
    }finally{act(()=>root.unmount());node.remove();}
  });
});

describe('M-EDIT-08 final verify: bound empty text shows no placeholder',()=>{
  const mount=(element:any)=>{const node=document.createElement('div');document.body.append(node);const root=createRoot(node);act(()=>root.render(<TextElement element={element} isSelected={false} onSelect={()=>{}}/>));return {node,done:()=>{act(()=>root.unmount());node.remove();}};};
  // Contract: Expected: no "Double click to edit" text; Condition: slot 'property.status' + empty content. Unbound empty keeps the placeholder.
  it('slot-bound empty text renders no placeholder',()=>{
    const {node,done}=mount({...createTextElement(),content:'',slot:'property.status'});
    try{expect(node.textContent).not.toContain('Double click to edit');}finally{done();}
  });
  it('unbound empty text still shows the placeholder',()=>{
    const {node,done}=mount({...createTextElement(),content:''});
    try{expect(node.textContent).toContain('Double click to edit');}finally{done();}
  });
});

// US-EDIT-084 AC2 — linked text with nothing in it is an empty outlined box, never "Double click to edit".
describe('US-EDIT-084 empty linked text', () => {
  it('TC-EDIT-084-03 an empty linked headline shows no placeholder words and is marked as empty', () => {
    const element = { ...createTextElement(), content: '', slot: 'property.headline' };
    const node = document.createElement('div'); document.body.append(node); const root = createRoot(node);
    try {
      act(() => root.render(<TextElement element={element} isSelected={false} onSelect={() => {}} />));
      expect(node.textContent).not.toContain('Double click to edit');
      expect(node.querySelector('[data-empty-linked]')).not.toBeNull();
    } finally { act(() => root.unmount()); node.remove(); }
  });
});

// US-EDIT-085 AC2 — the toast after a linked edit names the Listing field it changed.
import { vi } from 'vitest';
import { toast } from 'sonner';
import { commitEdit } from '../TextElement';
import { useCanvasStore } from '../../../hooks/useCanvasStore';
import { activateV3ListingWorkflow, deactivateV3ListingWorkflow } from '../../../hooks/useV3ListingWorkflow';
describe('US-EDIT-085 linked edit toast', () => {
  it('TC-EDIT-085-02 names Listing → Headline, and the old pending wording is gone', () => {
    const info = vi.spyOn(toast, 'info').mockImplementation(() => 0 as never);
    deactivateV3ListingWorkflow();
    useCanvasStore.setState({ elements: [{ ...createTextElement(), id: 'headline', slot: 'property.headline', content: 'Old' }], history: { past: [], future: [] } } as never);
    activateV3ListingWorkflow();
    const update = vi.fn();
    try {
      commitEdit(update, { id: 'headline', slot: 'property.headline' }, 'Lake-view living in Powai');
      expect(info).toHaveBeenCalledWith('Also changed in Listing → Headline. Apply listing updates to use it on other designs.');
      expect(JSON.stringify(info.mock.calls)).not.toContain('Listing change is pending');
      expect(useCanvasStore.getState().elements[0]).toMatchObject({ content: 'Lake-view living in Powai' });
      expect(update).not.toHaveBeenCalled();
    } finally { info.mockRestore(); deactivateV3ListingWorkflow(); }
  });
});
