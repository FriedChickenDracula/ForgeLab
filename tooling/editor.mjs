import {basicSetup} from 'codemirror';
import {python} from '@codemirror/lang-python';
import {oneDark} from '@codemirror/theme-one-dark';
import {EditorState} from '@codemirror/state';
import {EditorView,keymap} from '@codemirror/view';
import {indentWithTab} from '@codemirror/commands';
import {indentUnit} from '@codemirror/language';
export function mount(parent,doc,onEdit,onRun,onLimit){
 const view=new EditorView({parent,doc,extensions:[
  EditorState.changeFilter.of(tr=>{if(tr.docChanged&&tr.newDoc.length>120000){onLimit();return false}return true}),
  basicSetup,python(),oneDark,EditorState.tabSize.of(4),indentUnit.of("    "),
  EditorView.contentAttributes.of({'aria-label':'项目代码编辑器',autocapitalize:'off',autocorrect:'off'}),
  keymap.of([{key:'Mod-Enter',run:()=>{onRun();return true}},indentWithTab]),
  EditorView.updateListener.of(u=>{if(u.docChanged)onEdit(u.state.doc.toString())}),
  EditorView.theme({'&':{height:'100%',background:'#101316',fontSize:'15px'},'.cm-scroller':{overflow:'auto',lineHeight:'1.65',fontFamily:'var(--mono)'},'.cm-content':{padding:'15px 0'},'.cm-gutters':{background:'#15181b',color:'#7d858d',borderRight:'1px solid #2d3437'},'.cm-activeLine':{backgroundColor:'#242b2b'},'.cm-cursor':{borderLeftColor:'#bcf751'}}),
 ]});
 return {destroy:()=>view.destroy(),replace:value=>view.dispatch({changes:{from:0,to:view.state.doc.length,insert:value}}),go:n=>{const line=view.state.doc.line(Math.min(view.state.doc.lines,Math.max(1,n)));view.dispatch({selection:{anchor:line.from,head:line.to},scrollIntoView:true});view.focus()}};
}
