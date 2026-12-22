// 시청각실. 공통 엔진의 장면, 캐릭터, 입력과 상호작용 패널을 그대로 사용한다.
RoomFeatures.register(c => c.id === 'auditorium', (c, ui) => {
  'use strict'
  const { T, groups, nodes, fixed, items, scene, featureData, tell } = c
  const named = new Map(nodes.map(([name],i) => [name,groups[i]]))
  const byName = name => named.get(name)
  const screen = byName('av-screen')
  const remote = items.find(([i]) => c.label(i) === '리모컨')[0]
  const minY = -1.55
  const centre = c.meta.width / 2
  const profile = featureData.auditorium
  const surface = window.AuditoriumStage.surface(profile)
  const {floor, tilt, elevation, step, support} = surface
  c.group.add(window.AuditoriumStage.createMesh(T,surface))
  const mainLights = scene.children.filter(n => n.isLight).map(n => [n,n.intensity])
  const spot = new T.PointLight(0xffdaa1, 0, 8)
  spot.position.set(centre, 8.36, 2.97)
  scene.add(spot)
  const lens = byName('av-lens').children[0]
  lens.material = new T.MeshBasicMaterial()
  for (const m of byName('av-glass').children) {
    m.material = m.material.clone()
    Object.assign(m.material, { transparent:true, opacity:.28, depthWrite:false })
  }
  const distance = (x,y) => Math.hypot(c.state.x-x, c.state.y-y)
  const desk = () => distance(11.94,7.12) < 1.5 && c.state.y < 8.45
  const booth = () => c.state.x > 12.21 && c.state.y > 8.68 && distance(12.68,9.84) < 1.55
  const stage = () => elevation(c.state.x,c.state.y) === surface.stage.height && c.state.z >= surface.stage.height
  const canControl = () => desk() || booth() || c.state.held === remote
  const clamp = (x,lo,hi) => Math.min(hi, Math.max(lo,x))

  // 문짝 두 개씩을 같은 부모 아래에서 이동한다. 충돌 상자는 공통 walls와 참조를 공유한다.
  const doors = new Map()
  for (const leaf of featureData.doors) {
    const index = nodes[leaf.node][1]
    if (!doors.has(index)) {
      const [name,,[x,y,base],heading] = nodes[index]
      const [,,,width,,height] = nodes[leaf.node][4][0]
      const block = [0,0,0,0,0]
      doors.set(index, { x,y,base,width:2*width,height,side:heading===90,
        rear:name.startsWith('rear'), parent:groups[index], leaves:[], fraction:0, block })
      fixed.push(block)
    }
    doors.get(index).leaves.push(leaf)
  }
  function nearDoor(d, x, y, margin, reach) {
    const a = Math.abs(x-d.x), b = Math.abs(y-d.y)
    return (d.side ? b : a) < d.width/2+margin && (d.side ? a : b) < reach
  }
  function moveDoor(d, t) {
    d.fraction = t
    for (const {node,open,closed} of d.leaves) {
      groups[node].position.x = closed[0] + t*(open[0]-closed[0])
    }
    const dx = d.side ? .14 : d.width/2, dy = d.side ? d.width/2 : .15
    d.block.splice(0,5,d.x-dx,d.x+dx,d.y-dy,d.y+dy,t < .999 ? d.base+d.height : 0)
  }
  function ceiling(x,y) {
    let h = c.meta.height
    if (Math.abs(x-centre) < .39 && Math.abs(y-5.69) < .36) h = 2.59
    if ((Math.abs(x-1.53)<.41 || Math.abs(x-13.1)<.41) && Math.abs(y-8.25)<.44) h = 2.19
    for (const d of doors.values()) if (nearDoor(d,x,y,.12,.26)) h = Math.min(h,d.base+d.height)
    return h
  }
  function cutaway({mode,yaw}) {
    const full = mode <= 2, orbit = mode === 3
    const x = Math.sin(yaw), y = Math.cos(yaw)
    byName('av-outline').visible = !full
    byName('av-left').visible = full || (orbit && x <= .1)
    byName('av-right').visible = full || (orbit && x >= -.1)
    for (const name of ['av-rear','av-corridor']) byName(name).visible = full || (orbit && y <= .1)
    for (const name of ['av-front','av-partition','av-glass','av-screen']) byName(name).visible = full || (orbit && y > -.1)
    for (const d of doors.values()) d.parent.visible = full || (orbit && (d.rear ? y <= .1 : y > -.1))
  }

  // 교탁 모니터와 스크린이 같은 캔버스 텍스처를 공유한다.
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 720
  const ctx = canvas.getContext('2d')
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const pcMaterial = new T.MeshBasicMaterial({map:texture})
  const blank = new T.MeshBasicMaterial({color:0xf4f2ec})
  function display(parent, w, x,y,z,heading=0) {
    const plane = new T.Mesh(new T.PlaneGeometry(w,w*9/16),pcMaterial)
    plane.position.set(x,y,z)
    plane.rotation.set(Math.PI/2,0,heading,'ZXY')
    parent.add(plane)
    return plane
  }
  display(c.group,.568,11.858,7.059,1.235,Math.PI)
  const projection = display(screen,4.258,0,-.062,-1.202)
  const bars = document.createElement('canvas')
  bars.width=700
  bars.height=390
  const colors=bars.getContext('2d')
  ;['#eee','#efce60','#56cfc9','#60c288','#bf69a9','#e75c53','#526dc5'].forEach((col,i)=>{
    colors.fillStyle=col
    colors.fillRect(100*i,0,100,390)
  })
  const pattern = new T.CanvasTexture(bars)
  pattern.colorSpace=T.SRGBColorSpace
  const testImage=new T.MeshBasicMaterial({map:pattern})
  const noSignal=new T.MeshBasicMaterial({color:0x172634})
  function rect(x,y,w,h,col) {ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}
  function text(s,x,y,size,col='#fff') {
    ctx.fillStyle=col
    ctx.font='bold '+size+'px "Malgun Gothic",system-ui,sans-serif'
    ctx.fillText(s,x,y)
  }
  function disc(x,y,r,col) {
    ctx.fillStyle=col
    ctx.beginPath()
    ctx.arc(x,y,r,0,2*Math.PI)
    ctx.fill()
  }
  const mint='#70ead2'
  const slides=[
    ['인공위성의 원리','지구 주위를 도는 위성은 왜 땅에 떨어지지 않을까요?'],
    ['지구를 도는 힘','중력이 위성의 진행 방향을 계속 바꿉니다.'],
    ['우주에서 온 신호','위성은 전파로 지상국과 정보를 주고받습니다.'],
    ['궤도를 관찰해요','영상을 재생하고 위성이 한 바퀴 도는 시간을 재 보세요.']
  ]
  const programs=['발표 자료','궤도 영상','바탕 화면']
  const inputs=['컴퓨터','색상 테스트','빈 화면']
  const lighting=['수업','무대','영화']
  const audioModes=['음소거','강의','음악']
  let pc,projector,down,extension,source,light,audio,program,slide,playing,time,clock
  function draw() {
    rect(0,0,1280,720,pc?'#102c49':'#0a1019')
    if (pc) {
      rect(80,78,32,32,mint)
      text('GUSAN   /   SCIENCE LAB',133,106,28)
      if (program===0) {
        text('0'+(slide+1)+'    /    SATELLITE SYSTEMS',80,254,30,mint)
        text(slides[slide][0],76,360,78)
        text(slides[slide][1],80,441,25,'#cbe5f7')
        for (let i=0;i<4;i++) rect(80+i*76,606,61,9,slide===i?mint:'#557683')
        for(let i=0;i<62;i++){
          const a=i*Math.PI/31
          disc(973+188*Math.cos(a),345+188*Math.sin(a),2,'#719ebd')
        }
        disc(973,345,131,mint)
        disc(973,345,124,'#378db3')
        disc(948,327,98,'#42afb7')
        for(let i=-4;i<=4;i++){
          const w=Math.sqrt(124**2-(i*23)**2)
          rect(973-w,345+i*23,2*w,2,'#83d5db')
        }
        const a=slide*1.4-.8, x=973+188*Math.cos(a), y=345+188*Math.sin(a)
        disc(x,y,23,'#ffc368')
        for(const s of [-1,1])rect(x+43*s-16,y-11,32,22,'#d4e8f6')
      } else if(program===1) {
        for(let i=0;i<84;i++)disc(40+(i*271)%1196,145+(i*73)%422,1.8,'#b4d4e8')
        for(let i=0;i<90;i++){
          const a=i*Math.PI/45
          disc(640+398*Math.cos(a),354+210*Math.sin(a),2,'#5d8198')
        }
        disc(640,354,137,mint)
        disc(640,354,131,'#256b9a')
        disc(612,336,94,'#2aa2b2')
        const a=time*Math.PI/6,x=640+398*Math.cos(a),y=354+210*Math.sin(a)
        disc(x,y,33,'#ffcf7d')
        disc(x+61*Math.cos(4*a),y+61*Math.sin(4*a),12,'#fff')
        rect(80,606,1120,8,'#577089')
        rect(80,606,1120*time/12,8,mint)
        text(playing?'재생 중':'일시 정지',80,668,26)
        text('00:'+String(Math.floor(time)).padStart(2,'0')+'   /   00:12',990,668,26)
      } else {
        text('시청각실 컴퓨터',80,263,76)
        programs.forEach((name,i)=>{
          rect(80+383*i,332,354,192,['#207f81','#245787','#76526b'][i])
          text(name,104+383*i,413,39)
          text(['B / N   슬라이드 이동','V   재생 · 일시 정지','T   프로그램 전환'][i],104+383*i,476,23)
        })
        text('J   프로젝터      K   스크린      I   입력      L   조명      M   음향',80,633,28,mint)
      }
    }
    texture.needsUpdate=true
  }

  // 브라우저에서 직접 합성한 시험음과 영상 배경음. 사용자 입력으로만 소리를 시작한다.
  let ac, voice, note=-1
  function sound(frequency,duration) {
    if (!audio || !window.AudioContext) return
    ac ||= new AudioContext()
    if(ac.state==='suspended') ac.resume().catch(()=>{})
    const t=ac.currentTime, osc=ac.createOscillator(), gain=ac.createGain()
    osc.frequency.value=frequency
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(.055,t+.02)
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration)
    osc.connect(gain).connect(ac.destination)
    osc.start(t)
    osc.stop(t+duration)
    voice=osc
  }
  function silence() {
    if (voice) voice.stop()
    voice=null
    note=-1
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()})
  const meter = []
  for(let i=0;i<10;i++){
    const bar=new T.Mesh(new T.BoxGeometry(.034,.012,1),new T.MeshBasicMaterial({color:i<8?0x62ddab:0xffbc4a}))
    bar.position.set(12.4+i*.061,9.483,.98)
    c.group.add(bar)
    meter.push(bar)
  }
  function refresh() {
    draw()
    projection.material = !projector || source===2 ? blank : source===1 ? testImage : pc ? pcMaterial : noSignal
    projection.visible=down && extension===1
    lens.material.color.setHex(projector?0xffffff:0x252e3d)
    for(const [lamp,intensity] of mainLights)lamp.intensity=intensity*[1,.56,.14][light]
    spot.intensity=[0,16,1][light]
    if(!playing || audio!==2)silence()
  }

  // 스마트폰에서도 키보드 없이 조작할 수 있도록 공통 패널 안에 버튼을 둔다.
  const zoom = document.createElement('button')
  zoom.type='button'
  zoom.setAttribute('aria-label','교탁 모니터 닫기')
  zoom.style.cssText='position:fixed;top:50%;left:45%;transform:translate(-50%,-50%);width:min(67vw,110vh);border:5px solid #1c2a36;padding:0;box-shadow:0 10px 40px #0008;overflow:hidden;z-index:3'
  canvas.style.width='100%'
  zoom.append(canvas)
  zoom.hidden=true
  zoom.onclick=()=>{zoom.hidden=true}
  document.body.append(zoom)
  ui.panel.setAttribute('data-room','auditorium')
  ui.panel.style.maxHeight='calc(100dvh - 132px)'
  ui.panel.style.overflowY='auto'
  ui.panel.style.touchAction='pan-y'
  ui.add('Digit5','5 객석 옆면',()=>{
    c.overview(Math.PI/2,.085,.684,4.4)
    tell('객석 뒤쪽이 무대 쪽보다 '+Math.round(profile.rise*100)+'cm 높아요 · 추정치')
  })
  ui.add('Digit6','6 무대 곡선',()=>{
    c.overview(.15,1.04,.53,7.25)
    tell('무대 중앙이 양옆 벽보다 '+Math.round((surface.stage.shoulder-surface.stage.tip)*100)+'cm 앞에 있어요')
  })
  const seatButton=ui.add('KeyC','C 앉기',()=>{
    if(c.state.seat)return c.sitAt(null)
    const chair=ui.nearest(featureData.seats,s=>groups[s.node].position,1.19)
    if(!chair)return tell('객석 가까이에서 시도하세요')
    const p=groups[chair.node].position
    if(!c.clear(p.x,p.y,-1))return tell('통로 쪽으로 이동하세요')
    if(c.sitAt(p,0,p.z+.46))tell('C · 일어나기')
  })
  function focus() {
    if (!zoom.hidden){zoom.hidden=true;return}
    if(c.label(c.state.held||0)==='마이크'){
      sound(659,.55)
      return tell(audio?'마이크 시험음':'음소거 상태입니다')
    }
    if(c.label(c.state.held||0)==='안내 책자')return toggleHelp()
    if(!desk())return tell('무대 오른쪽 교탁에서 사용하세요')
    zoom.hidden=false
    tell('F 또는 화면을 눌러 닫기')
  }
  const focusButton=ui.add('KeyF','F 모니터',focus)
  const tools=[]
  let expanded=false
  function toggleHelp() {
    expanded=!expanded
    for(const button of tools)button.hidden=!expanded
    helpButton.textContent=expanded?'H 접기':'H 장비'
    updateTips()
  }
  const helpButton=ui.add('KeyH','H 장비',toggleHelp)
  function command(key) {
    if(!canControl() && !(stage() && 'JKI'.includes(key)))return tell('교탁이나 조정실로 가거나 리모컨을 집으세요')
    if(!pc && 'TBNV'.includes(key))return tell('P로 컴퓨터를 켜세요')
    let message
    switch(key) {
      case 'P':
        pc=!pc
        playing=false
        program=slide=time=0
        message=pc?'컴퓨터 켜짐':'컴퓨터 꺼짐'
        break
      case 'T':
        program=(program+1)%3
        playing=false
        message=programs[program]
        break
      case 'B':
      case 'N': {
        const delta=key==='B'?-1:1
        if(program===1) {
          time=(time+2*delta+12)%12
          message='영상 '+time.toFixed(1)+'초'
        } else {
          program=0
          slide=(slide+delta+slides.length)%slides.length
          message=(slide+1)+' / '+slides.length+' · '+slides[slide][0]
        }
        break
      }
      case 'V':
        program=1
        playing=!playing
        message=playing?'영상 재생':'영상 일시 정지'
        break
      case 'J':
        projector=!projector
        message=projector?'프로젝터 켜짐':'프로젝터 꺼짐'
        break
      case 'K':
        down=!down
        message=down?'스크린 내리기':'스크린 올리기'
        break
      case 'I':
        source=(source+1)%3
        message='입력 · '+inputs[source]
        break
      case 'L':
        light=(light+1)%3
        message='조명 · '+lighting[light]
        break
      case 'M':
        audio=(audio+1)%3
        message='음향 · '+audioModes[audio]
        break
    }
    refresh()
    if(key==='M')sound(audio===1?659:880,.34)
    if(playing && audio===2) {
      note=Math.floor(time/.375)
      sound(notes[note%8],.36)
    }
    tell(message)
    updateTips()
  }
  const notes=[523,659,784,988,784,659,523,392]
  for (const [key,title] of Object.entries({P:'PC',T:'프로그램',B:'이전',N:'다음',V:'재생 / 정지',J:'프로젝터',K:'스크린',I:'입력',L:'조명',M:'음향'})) {
    const b=ui.add('Key'+key,key+' '+title,()=>command(key))
    b.hidden=true
    tools.push(b)
  }
  function updateTips() {
    const s=c.state
    const name=c.label(s.held||0)
    const guidance=s.held===remote ? '리모컨 사용 중' : booth() ? '조정실 · H 장비 조작' : desk() ? 'E 리모컨 · F 모니터' :
      stage()?'J 프로젝터 · K 스크린 · I 입력': '무대 오른쪽 교탁에서 E로 리모컨을 집으세요.'
    const status=(pc?programs[program]:'PC 꺼짐')+' · '+(projector?inputs[source]:'투사 꺼짐')+' · '+lighting[light]+' · '+audioModes[audio]
    ui.help.hidden=s.mode>=3 && !expanded
    const hint=expanded?guidance+' '+status+' · 영상에서 B/N은 2초 이동':guidance
    if(ui.help.textContent!==hint)ui.help.textContent=hint
    const title=s.seat?'C 일어나기':'C 앉기'
    if(seatButton.textContent!==title)seatButton.textContent=title
    const action=name==='안내 책자'?'F 읽기':name==='마이크'?'F 시험음':zoom.hidden?'F 모니터':'F 닫기'
    if(focusButton.textContent!==action)focusButton.textContent=action
  }

  // 바닥에 놓인 소품은 경사각을 따른다. 손에 들거나 상판에 올리면 수평으로 되돌린다.
  function alignItem(g, held) {
    const {x,y,z}=g.position
    g.rotation.x=!held && Math.abs(z-floor(x,y))<.00001 ? tilt(y) : 0
  }
  // 소품의 바닥 전체가 같은 면에 놓이고 다른 소품이나 문턱과 겹치지 않아야 한다.
  function candidate() {
    const s=c.state
    const match=ui.nearest(items.filter(([i])=>{
      const p=groups[i].position
      return Math.hypot(s.x-p.x,s.y-p.y)<1.15 && Math.abs(s.z-p.z)<1.55 && (c.clear(p.x,p.y,i) ||
        (desk() && i===remote && Math.hypot(p.x-12.24,p.y-7.224)<.01))
    }),([i])=>groups[i].position,1.15)
    return match?.[0] || 0
  }
  function drop() {
    const {held,x,y,z,face,yaw,mode}=c.state
    const [,,w,d,h]=items.find(([i])=>i===held)
    const a=mode===1?yaw:face
    for(const dist of [.6,.46,.78,.36,.93]) {
      const u=x+Math.sin(a)*dist, v=y+Math.cos(a)*dist
      if(u-w/2<0 || v-d/2<minY || u+w/2>c.meta.width || v+d/2>c.meta.depth || !c.clear(u,v,-1))continue
      if([...doors.values()].some(g=>nearDoor(g,u,v,.16,.28)))continue
      const hits=fixed.filter(([l,r,b,t,k])=>k>0 && u+w/2>l && u-w/2<r && v+d/2>b && v-d/2<t)
      const base=support(u,v,w,d)
      if(base===null)continue
      const top=Math.max(base,...hits.map(r=>r[4]))
      if(top>z+1 || top+h>ceiling(u,v))continue
      if(top>base && !hits.some(([l,r,b,t,k])=>k===top && u-w/2>=l && u+w/2<=r && v-d/2>=b && v+d/2<=t))continue
      if(items.some(([i,,ow,od,oh])=>{
        const p=groups[i].position
        return i!==held && Math.abs(u-p.x)<(w+ow)/2+.005 && Math.abs(v-p.y)<(d+od)/2+.005 &&
          p.z<top+h && p.z+oh>top
      }))continue
      groups[held].position.set(u,v,top)
      groups[held].rotation.z=0
      c.release()
      return tell('내려놓았어요')
    }
    tell('물건을 놓을 평평한 곳을 향해 주세요')
  }

  function reset() {
    pc=projector=down=true
    program=source=light=slide=clock=time=0
    extension=audio=1
    screen.scale.z=1
    playing=false
    zoom.hidden=true
    if(expanded)toggleHelp()
    for(const d of doors.values())moveDoor(d,0)
    refresh()
  }
  return {
    minY, minPitch:.055, ceiling, candidate, drop, reset, floor, tilt, elevation, step, alignItem,
    layoutKey: '-slope-'+JSON.stringify(profile),
    jumpLimit:(x,y)=>Math.min(.99+floor(x,y),ceiling(x,y)-1.42),
    canSitHolding:i=>i===remote,
    use(){
      if(desk())focus()
      else if(booth())command('M')
      else if(stage())command('K')
      else tell('소품 또는 장비에 가까이 가세요')
    },
    key(code){
      if(code!=='Escape')return false
      if(!zoom.hidden){zoom.hidden=true;return true}
      if(expanded){toggleHelp();return true}
      return false
    },
    after() {
      const {held,x,y,z,face}=c.state
      if(!held)return
      const p=groups[held].position
      // 손과 벽 사이가 좁으면 물건을 당기고 낮은 상판 위에서는 조금 들어 올린다.
      for(const length of [.34,.24,.14,0]) {
        const u=x+length*Math.sin(face),v=y+length*Math.cos(face)
        let height=z+.69
        for(const [l,r,b,t,h] of fixed)if(h>height && u>l-.14 && u<r+.14 && v>b-.14 && v<t+.14)height=h+.006
        if(height<=z+1.15){p.set(u,v,height);break}
      }
    },
    beforeMove(dt){
      const s=c.state
      for(const d of doors.values()) {
        const open=nearDoor(d,s.x,s.y,.43,1.08)
        // 탭 복원 직후 캐릭터가 문턱에 있으면 먼저 문을 열어 준다.
        const next=nearDoor(d,s.x,s.y,.17,.32) ? 1 : clamp(d.fraction+dt*(open?4.5:-2.4),0,1)
        if(next!==d.fraction)moveDoor(d,next)
      }
    },
    update(dt){
      cutaway(c.state)
      if(!desk())zoom.hidden=true
      if(extension!==Number(down)) {
        extension=clamp(extension+dt*(down?1.17:-1.17),0,1)
        screen.scale.z=Math.max(.004,extension)
        projection.visible=extension===1
      }
      if(playing) {
        const previous=Math.floor(time*24)
        time=(time+dt)%12
        if(Math.floor(time*24)!==previous)draw()
        if(audio===2 && note!==Math.floor(time/.375)){
          note=Math.floor(time/.375)
          sound(notes[note%8],.36)
        }
      }
      clock+=dt
      meter.forEach((m,i)=>{
        m.scale.z=audio ? (.033+.025*Math.sin(i*1.68+clock*(playing?8:2)))*audio*.73 : .002
        m.position.z=.961+m.scale.z/2
      })
      updateTips()
    }
  }
})
