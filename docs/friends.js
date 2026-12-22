// 홈의 벡터 캐릭터와 탐방용 3D 모델이 같은 얼굴, 색, 동작 시간을 사용한다.
(function(global) {
'use strict'
const list=[
  ['chiikawa','치이카와','손 흔들기','#fffcf9','#ffdfe6'],
  ['hachiware','하치와레','빙글 돌기','#fffdfb','#d6eff8'],
  ['usagi','우사기','깡충 두 번','#ffefc3','#ffebbb'],
  ['momonga','모몽가','꼬리 비행','#fffcfc','#dfe6ff'],
  ['kuri','쿠리만쥬','새콤한 표정','#ffeac6','#f5dfce'],
  ['shisa','시사','응원 댄스','#fff0ce','#ffddc8'],
  ['rakko','랏코','수련 자세','#fff1d3','#d1efe6'],
  ['kani','카니','집게 춤','#ffeae9','#ffd9e0']
].map(([id,name,action,fur,tint])=>({id,name,action,fur,tint}))
const find=id=>list.find(item=>item.id===id)
const ink='#422926',blue='#579bad',salmon='#ffaaa9',orange='#f5a16f'
const either=fn=>[-1,1].map(fn).join('')
const oval=(x,y,a,b,c,extra='')=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+c+'" '+extra+'/>'
const path=(d,c='none',extra='')=>'<path d="'+d+'" fill="'+c+'" '+extra+'/>'
const mirror=(s,content)=>s===1?content:'<g transform="translate(200 0) scale(-1 1)">'+content+'</g>'
// 정면 좌표는 머리 중앙 (100, 108), 반지름 (74, 60) 기준.
function face(id,active=false){
  const lion=id==='shisa',otter=id==='rakko',sugar=id==='kuri'&&active
  const lines=[]
  function e(x,y,a,b,c){lines.push([c,0,[x,y,a,b]])}
  function p(d,c='none',w=2.8){lines.push([c,w,d])}
  if(id==='hachiware')p('M19 40H181V79Q136 91 100 64Q75 90 19 78Z',blue,3.5)
  if(id==='kani')p('M18 29H182V85Q99 63 18 85Z',salmon,0)
  if(id==='kuri')p('M27 40H173V55C150 87 52 87 27 55Z','#a36c52',3.7)
  if(id==='momonga')e(100,104,9.5,10,'#c0e7f3')
  if(otter)p('M56 78L53 92L59 97L51 97L43 108L45 97L39 91L47 91Z','#ffdf7a',2.2)
  for(const s of [-1,1]){
    const x=100+s*24,y=id==='kuri'?104:103
    e(100+s*42,117,otter?11:12,8.5,'#ffbdc9')
    for(const n of [-1,0,1]){const a=100+s*42+n*5;p('M'+(a+1.3)+' 114l-2.6 6','none',2.15)}
    e(x,y,sugar?9:9.2,otter||id==='momonga'?6.8:9,ink)
    e(x-.6,y-2.85,5,3,'#fffefa')
    if(!sugar)e(x+1,y+4,3.2,1.25,'#fffefa')
    if(lion)p(s===1?'M123 92Q114 92 115 86Q116 80 122 83Q126 79 134 81Q131 91 123 92Z':'M77 92Q86 92 85 86Q84 80 78 83Q74 79 66 81Q69 91 77 92Z',orange,2)
    else if(id==='usagi')p(s===1?'M118 68Q140 70 145 91':'M82 68Q60 70 55 91','none',3.6)
    else if(sugar)p('M'+(x-s*13)+' 101l'+(-s*4)+' -5M'+(x-s*11)+' 104l'+(-s*3)+' 4','none',2.6)
    else if(id==='kani')p(s===1?'M116 83l7 4M117 88l5 3':'M84 83l-7 4M83 88l-5 3','none',2)
    else if(id!=='kuri')p(id==='chiikawa'?(s===1?'M117 82Q122 81 127 86':'M83 82Q78 81 73 86'):'M'+x+' 87l'+(s*3)+' '+(otter||id==='momonga'?-2:0),'none',2.4)
  }
  if(id==='momonga'||lion||sugar){
    const h=sugar?147:lion?131:138
    p('M92 118Q100 113 108 118Q108 '+h+' 100 '+h+'Q92 '+h+' 92 118Z',ink,1.7)
    e(100,h-6,4.7,4.3,'#ffabb7')
    if(sugar){p('M96 121l4 4 4-4','#fff',.7);p('M96 137l4-5 4 5','#fff',.7)}
  }
  p('M89 115Q94 124 100 115Q105 123 111 115M100 112v3','none',3)
  if(otter)p('M96 112h8l-4 5Z',ink,1.8)
  if(!sugar&&id!=='momonga'&&!lion)p(id==='usagi'?'M104 119q2 4-3 5':'M97 124q3 1.5 6 0','none',2.1)
  return lines
}
let copy=0
function portrait(person){
  const {id,fur:f}=person
  const bun=id==='usagi',cat=id==='hachiware',fly=id==='momonga',crab=id==='kani',lion=id==='shisa',nut=id==='kuri',otter=id==='rakko'
  const disk=(x,y,a,b,c)=>oval(x,y,a,b,c,'stroke="none"')
  let tail='',fore='',cap='',sides=''
  if(fly)tail=path('M48 123C-11 16 177-22 182 90Q190 153 147 172Z','#a8def3')+path('M53 69l-7-21M70 57l-4-22M91 52l3-27M119 54l9-26M139 56l15-16M158 68l14-9M165 88l22-5')
  if(cat)tail=path('M146 183q34-3 26-32q-3-9-10-5q-5 2-3 9q3 14-15 14Z',blue)
  if(lion)tail=path('M60 180q-33 13-35-12q12 4 19-3q9-8 16 15Z',orange)
  if(otter)tail=path('M130 200q44 7 54-48l-35-12Z','#fff')+path('M161 153l11 7')
  if(crab)cap=path('M95 54L85 35M105 53l12-19')
  if(cat)cap=path('M36 84Q47 22 59 30Q65 31 81 58L119 58Q136 26 143 30Q153 34 165 84Z',blue)

  if(otter)cap=path('M61 60l-5-6M72 55l-3-7M89 51v-6M111 51v-6M127 55l3-8M139 59l5-6')
  const ear=either(s=>{
    let shape=''
    if(bun)shape=path('M104 56C104 28 111 6 120 6Q139 5 125 61Z',f)+path('M111 54Q118 5 124 17Q128 24 119 57Z','#ffb8c6','stroke="none"')
    if(crab)shape=path('M137 65Q132 34 160 24L159 35L172 32Q177 63 146 69Z',salmon)
    if(fly)shape=oval(146,60,23,25,f)+disk(146,60,14,17,'#c9e9f3')+path('M152 55q-10 5-11 15')
    if(lion)shape=path('M125 57Q135 39 145 43L154 40Q163 61 146 65Z',f)+path('M143 51q-5 1-7 5','none','stroke-width="2.7"')
    if(id==='chiikawa')shape=oval(134,52,10,11,f)
    if(otter)shape=oval(169,89,6,5,ink)
    if(nut)shape=path('M143 61q30 2 10 12',f)
    return '<g class="ear">'+mirror(s,shape)+'</g>'
  })
  if(lion)sides=either(s=>mirror(s,[0,1,2].map(k=>'<g transform="rotate('+(-30+k*30)+' 100 109)">'+path('M150 90Q180 74 186 106L191 111Q185 136 154 122Z',orange)+path('M154 102q14-5 21 7')+'</g>').join('')))
  if(otter)fore=path('M36 138Q99 163 164 138Q172 159 152 166Q98 187 47 165Q31 158 36 138Z','#fff')+oval(99,174,12,4,ink)
  if(fly)fore=either(s=>mirror(s,path('M174 108q10-7 20-2M176 119q10-2 17 3M173 130q8 1 14 7M170 140q10 4 11 9','none','stroke-width="3"')))
  const silhouette='M47 151C13 130 20 80 53 61Q100 33 147 61C180 80 187 130 153 151C160 177 146 195 128 198Q100 205 72 198C54 195 40 177 47 151Z'
  const flat=faceSvg(face(id)),changed=nut?faceSvg(face(id,true)):''
  function faceSvg(items){
    return items.map(([c,w,d])=>typeof d==='string'?path(d,c,'stroke-width="'+w+'"'):disk(...d,c)).join('')
  }
  const foot=either(s=>mirror(s,path('M118 192Q118 213 127 211Q135 210 134 189',otter?ink:f)))
  const arm=either(s=>'<g class="paw">'+mirror(s,path(lion?'M148 148q25-11 19 3q-3 7-18 5':'M150 150Q166 158 158 175Q153 183 149 175Q146 172 147 164',otter?ink:f))+'</g>')
  const name='mask-'+id+'-'+(++copy)
  // 얼굴 무늬는 몸의 윤곽 안에만 그린다.
  const hair=cat||crab||nut
  const border=hair?path(silhouette,'none'):''
  const colors=hair?'<clipPath id="'+name+'"><path d="'+silhouette+'"/></clipPath>':''
  const inner=hair?'<g clip-path="url(#'+name+')">'+flat+'</g>':flat
  const blend=cat?path('M40 76Q46 61 55 50L68 47L80 61L120 61L132 47L145 50L160 76Q121 80 100 61Q78 80 40 76',blue,'stroke="none"'):''
  return '<svg class="friend f-'+id+'" viewBox="0 0 200 220" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">'+colors+
    '<g stroke="'+ink+'" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">'+
    '<g class="tail">'+tail+'</g>'+sides+cap+ear+foot+path(silhouette,f)+
    '<g class="face">'+inner+'</g>'+border+blend+(nut?'<g class="sour" clip-path="url(#'+name+')">'+changed+'</g>':'')+arm+fore+'</g></svg>'
}
function fromURL(search){
  const current=find(new URLSearchParams(search).get('avatar'))
  if(current)return current
  try{return find(sessionStorage.getItem('gusan-avatar'))||list[0]}catch{return list[0]}
}
function remember(person){try{sessionStorage.setItem('gusan-avatar',person.id)}catch{}}
global.Friends={list,find,fromURL,remember,portrait,face,ink,blue,orange,salmon}
})(window)
