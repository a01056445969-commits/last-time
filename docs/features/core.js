(function(g){
'use strict';
const registry=[];
function register(match,create){registry.push({match,create})}
function attach(ctx){
 const entry=registry.find(r=>r.match(ctx));if(!entry)return null;
 const panel=document.getElementById('room-tools');panel.hidden=false;panel.replaceChildren();
 const buttons=document.createElement('div');buttons.className='tool-buttons';panel.append(buttons);
 const help=document.createElement('div');help.className='help';help.textContent='물체 가까이에서 기능 버튼을 누르세요.';panel.append(help);
 const actions=new Map();
 const ui={
 panel, help,
 add(code,text,fn){const button=document.createElement('button');button.textContent=text;button.type='button';button.onclick=()=>{fn();button.blur()};buttons.append(button);if(code)actions.set(code,fn);return button},
 nearest(list,getPos=p=>p.position,max=1.5){const s=ctx.state;let best=null,dist=max;for(const item of list){const p=getPos(item);if(!p)continue;const x=p.x??p[0],y=p.y??p[1],d=Math.hypot(x-s.x,y-s.y);if(d<dist){dist=d;best=item}}return best},
 seatTarget(extra=[]){const regular=(ctx.featureData.seats||[]).slice();for(const [i,p,w,d,h] of ctx.items)if(/chair|stool|seat|의자/i.test(ctx.label(i))&&!regular.some(s=>s.node===i))regular.push({node:i,heading:0,height:Math.min(.50,h*.52)});
 return ui.nearest(regular.concat(extra),s=>s.node!=null?ctx.position(s.node):s.position,1.45)},
 sit(extra=[]){if(ctx.state.seat)return ctx.sitAt(null);const target=ui.seatTarget(extra);if(!target)return ctx.tell('가까운 의자를 찾지 못했어요');const p=target.node!=null?ctx.position(target.node):new ctx.T.Vector3(...target.position);ctx.sitAt(p,(target.heading||0)*Math.PI/180,target.height||.45)},
 };
 const feature=entry.create(ctx,ui)||{};
 return {...feature,key(code){if(feature.key?.(code))return true;const fn=actions.get(code);if(fn){fn();return true}return false}};
}
g.RoomFeatures={register,attach};
})(window);
