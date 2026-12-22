RoomFeatures.register(c=>c.id==='broadcast_room',(c,ui)=>{
 const modal=document.createElement('dialog')
 modal.style.cssText='padding:0;border:none;background:#102435;color:white;width:100vw;height:100dvh;max-width:100vw;max-height:100dvh;margin:0'
 modal.innerHTML='<div style="display:flex;align-items:center;justify-content:space-between;padding:0 12px;height:46px"><b>방송 장비 연습 · 로컬 전용</b><button type="button">탐방으로 돌아가기</button></div><iframe title="방송실 장비" style="width:100%;height:calc(100% - 46px);border:0;display:block"></iframe>'
 document.body.append(modal)
 const frame=modal.querySelector('iframe')
 let ready=false,action,bright=true
 const lights=c.scene.children.filter(x=>x.isLight).map(x=>[x,x.intensity])
 function light(b){bright=b;for(const [l,i] of lights)l.intensity=i*(bright?1:.28)}
 function enter(k){
  window.dispatchEvent(new Event('blur'))
  action=k;modal.showModal()
  if(ready)frame.contentWindow.openTool(k)
  else frame.src='broadcast_pc.html'
 }
 frame.onload=()=>{if(frame.contentWindow.openTool){ready=true;if(modal.open)frame.contentWindow.openTool(action)}}
 modal.querySelector('button').onclick=()=>modal.close()
 modal.onclose=()=>{if(ready)frame.contentWindow.stopTool()}
 modal.onkeydown=e=>e.stopPropagation()
 ui.add('KeyF','F 앉기',()=>ui.sit())
 ui.add('KeyL','L 조명',()=>light(!bright))
 for(const [code,title] of [['P','방송 PC'],['M','믹서'],['C','카메라']])ui.add('Key'+code,code+' '+title,()=>enter(code))
 ui.help.textContent='E 의자 이동 · 장비 화면은 별도 연습 모드'
 return {busy:()=>modal.open,reset(){light(true);modal.close()}}
})
