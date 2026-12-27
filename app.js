import OBR from "https://esm.sh/@owlbear-rodeo/sdk@2";
const KEY = "br.monsterai.demo/state";
const $ = id => document.getElementById(id);
let state = {players:[], monsters:[], running:false};
let busy=false;
const status = text => { $("status").textContent=text; };
const number = (id,min,max) => { const n=Number($(id).value); return Number.isFinite(n)?Math.max(min,Math.min(max,n)):min; };
const isCharacter = item => item.layer === "CHARACTER" && item.type === "IMAGE";
async function items(){return (await OBR.scene.items.getItems()).filter(isCharacter);}
async function save(){await OBR.scene.setMetadata({[KEY]:state});}
function row(item,kind){
 const div=document.createElement('div'); div.className='row';
 const span=document.createElement('span'); span.textContent=item.name||'Sem nome';
 const label=document.createElement('label'); label.style.margin='0';
 const input=document.createElement('input');input.type='checkbox';input.checked=state[kind].includes(item.id);
 input.addEventListener('change',async()=>{state[kind]=input.checked?[...new Set([...state[kind],item.id])]:state[kind].filter(id=>id!==item.id); if(kind==='players'&&input.checked)state.monsters=state.monsters.filter(id=>id!==item.id);if(kind==='monsters'&&input.checked)state.players=state.players.filter(id=>id!==item.id);await save();await refresh();});
 label.append(input);label.append(document.createTextNode(kind==='monsters'?' IA ativa':' Alvo'));div.append(span,label);return div;
}
async function refresh(){
 const list=await items();const ids=new Set(list.map(x=>x.id));state.players=state.players.filter(id=>ids.has(id));state.monsters=state.monsters.filter(id=>ids.has(id));
 $('players').replaceChildren(...list.filter(x=>!state.monsters.includes(x.id)).map(x=>row(x,'players')));
 $('monsters').replaceChildren(...list.filter(x=>!state.players.includes(x.id)).map(x=>row(x,'monsters')));
 status(`${state.monsters.length} monstro(s) ativo(s), ${state.players.length} alvo(s).`);
}
async function tick(){
 if(busy||!state.running||!state.monsters.length||!state.players.length)return;
 busy=true;
 try{
 const list=await items();const targets=list.filter(x=>state.players.includes(x.id));
 const speed=number('speed',1,200);const radius=number('radius',10,5000);
 const changes=[];
 for(const monster of list.filter(x=>state.monsters.includes(x.id))){
 let nearest=null,dist=Infinity;
 for(const target of targets){const d=Math.hypot(target.position.x-monster.position.x,target.position.y-monster.position.y);if(d<dist){dist=d;nearest=target;}}
 if(!nearest||dist<15||dist>radius)continue;
 const step=Math.min(speed,dist-15);
 changes.push({id:monster.id,x:monster.position.x+(nearest.position.x-monster.position.x)*step/dist,y:monster.position.y+(nearest.position.y-monster.position.y)*step/dist});
 }
 if(changes.length){const map=new Map(changes.map(c=>[c.id,c]));await OBR.scene.items.updateItems(changes.map(c=>c.id),draft=>{for(const item of draft){const c=map.get(item.id);if(c){item.position.x=c.x;item.position.y=c.y;}}});}
 }catch(e){status('Erro na movimentação: '+e.message);}finally{busy=false;}
}
OBR.onReady(async()=>{
 try{
 const saved=(await OBR.scene.getMetadata())[KEY];if(saved&&typeof saved==='object')state={players:Array.isArray(saved.players)?saved.players:[],monsters:Array.isArray(saved.monsters)?saved.monsters:[],running:false};
 $('refresh').addEventListener('click',refresh);
 $('stop').addEventListener('click',async()=>{state.monsters=[];await save();await refresh();});
 state.running=true;await refresh();setInterval(tick,1000);
 }catch(e){status('Erro de conexão: '+e.message);}
});
