// Vercel Node function. Fixed public sources only. No account data or caller-supplied URLs.
'use strict'
const boards={notice:'209744&mi=230303',club:'210332&mi=230990',council:'232117&mi=253077'}
const day=(ms,n=0)=>new Date(ms+(9+24*n)*3600000).toISOString().slice(0,10).replace(/-/g,'')
const clean=s=>String(s??'').slice(0,2500).replace(/<[^>]*>/g,' ').replace(/&(amp|quot|lt|gt|nbsp|#39);/g,(_,k)=>({amp:'&',quot:'"',lt:'<',gt:'>',nbsp:' ','#39':"'"}[k])).replace(/\s+/g,' ').trim().slice(0,180)
function issue(kind){const e=Error(kind);e.kind=kind;throw e}
function reason(e){
 if(e.kind)return e.kind
 if(e.name==='TimeoutError'||e.name==='AbortError')return 'TIMEOUT'
 const code=e.cause?.code||e.code
 if(['ENOTFOUND','EAI_AGAIN','ECONNRESET','ECONNREFUSED','ETIMEDOUT','UND_ERR_CONNECT_TIMEOUT','UND_ERR_SOCKET','CERT_HAS_EXPIRED','UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','ERR_TLS_CERT_ALTNAME_INVALID'].includes(code))return code
 return e.name==='TypeError'?'NETWORK':'PARSE_ERROR'
}
async function load(url,json){
 const signal=AbortSignal.timeout(6600),origin=new URL(url).origin
 // A private, short-lived cookie jar per public board request. No browser cookies.
 const jar=new Map(),visited=new Set()
 let lastCookie=false
 for(let i=0;i<6;i++){
  const target=new URL(url)
  const headers={accept:json?'application/json, */*':'text/html, */*','accept-language':'ko-KR,ko;q=0.9'}
  if(!json){
   const pairs=[]
   for(const [key,c] of jar){
    if(c.until<=Date.now()){jar.delete(key);continue}
    if(target.pathname===c.path||target.pathname.startsWith(c.path.endsWith('/')?c.path:c.path+'/'))pairs.push(c.pair)
   }
   if(pairs.length)headers.cookie=pairs.join('; ')
  }
  const state=target.href+'\n'+(headers.cookie||'')
  if(visited.has(state))issue(lastCookie?'REPEATED_WITH_SESSION':'REPEATED_WITHOUT_SESSION')
  visited.add(state)
  const r=await fetch(target.href,{signal,redirect:'manual',headers})
  if([301,302,303,307,308].includes(r.status)){
   const to=r.headers.get('location')
   await r.body?.cancel?.()
   if(!to)issue('REDIRECT_NO_LOCATION')
   const next=new URL(to,url)
   if(next.origin!==origin||next.username||next.password)issue('REDIRECT_BLOCKED')
   if(!json){
    const lines=r.headers.getSetCookie?.()||[r.headers.get('set-cookie')||'']
    for(const line of lines){
     const pair=line.split(';')[0].trim()
     if(!/^[A-Za-z0-9_.-]+=[\x21-\x7e]*$/.test(pair)||pair.length>4096)continue
     const domain=line.match(/;\s*domain=\.?([^;]+)/i)?.[1]?.trim().toLowerCase()
     if(domain&&domain!==target.hostname&&!target.hostname.endsWith('.'+domain))continue
     const path=line.match(/;\s*path=(\/[^;]*)/i)?.[1]||target.pathname.slice(0,target.pathname.lastIndexOf('/'))||'/'
     const age=line.match(/;\s*max-age=(-?\d+)/i)?.[1]
     const until=age!==undefined?Date.now()+Number(age)*1000:Date.parse(line.match(/;\s*expires=([^;]+)/i)?.[1]||'')
     jar.set(path+'\n'+pair.split('=')[0],{pair,path,until:Number.isFinite(until)?until:Infinity})
    }
   }
   next.hash=''
   url=next.href;lastCookie=jar.size>0
   continue
  }
  if(!r.ok)issue('HTTP_'+r.status)
  if(+r.headers?.get('content-length')>2000000)issue('RESPONSE_SIZE')
  if(!r.text)return r.json()
  const raw=await r.text()
  if(!raw.trim())issue('EMPTY_RESPONSE')
  if(!json)return raw
  try{return JSON.parse(raw.replace(/^\uFEFF/,''))}
  catch{
   const code=raw.match(/<CODE>\s*((?:INFO|ERROR)-\d{3})\s*<\/CODE>/i)?.[1]
   if(code)return {RESULT:{CODE:code}}
   issue(/<html|<!doctype/i.test(raw)?'HTML_INSTEAD_OF_JSON':'INVALID_JSON')
  }
 }
 issue('REDIRECT_LOOP')
}
function posts(html){
 const result=[]
 for(const row of html.slice(0,1600000).matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)){
  const cells=[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td\s*>/gi)].map(m=>m[1])
  const date=cells.map(clean).find(v=>/^20\d\d[./-]\d{1,2}[./-]\d{1,2}\.?(?:\s+\d\d?:\d\d(?::\d\d)?)?$/.test(v))
  const link=cells.map(c=>c.match(/<a\b[^>]*>([\s\S]*?)<\/a\s*>/i)).find(m=>m&&clean(m[1]).length>1&&!/^(첨부파일|다운로드|\d+)$/.test(clean(m[1])))
  if(!date||!link)continue
  const title=clean(link[1])
  if(title&&!result.some(v=>v.title===title))result.push({date,title})
  if(result.length>=5)break
 }
 if(!result.length&&!/등록된 (게시물|게시글|자료)이 없습니다/.test(html))issue(/접근이 제한|접근이 차단|Access Denied/i.test(html)?'ACCESS_DENIED':'BOARD_FORMAT')
 return result
}
async function neis(type,now){
 const meal=type==='mealServiceDietInfo',today=day(now),until=day(now,13)
 const args=new URLSearchParams({Type:'json',ATPT_OFCDC_SC_CODE:'S10',SD_SCHUL_CODE:'9010516',pIndex:'1',pSize:process.env.NEIS_API_KEY?.trim()?'100':'5',
  ...meal?{MLSV_YMD:today}:{AA_FROM_YMD:today,AA_TO_YMD:until}})
 const key=process.env.NEIS_API_KEY?.trim()
 if(key)args.set('KEY',key)
 const data=await load('https://open.neis.go.kr/hub/'+type+'?'+args,true)
 const code=data?.RESULT?.CODE||data?.[type]?.[0]?.head?.find(x=>x.RESULT)?.RESULT?.CODE
 if(code&&code!=='INFO-000'&&code!=='INFO-200')issue(/^(INFO|ERROR)-[0-9]{3}$/.test(code)?'NEIS_'+code:'NEIS_ERROR')
 if(code==='INFO-200')return {rows:[],limited:false}
 const [head,body]=data[type]||[],rows=body?.row
 if(!Array.isArray(rows))issue('NEIS_FORMAT')
 if(rows.some(r=>String(r.SCHUL_NM).trim()!=='구산고등학교'||String(r.SD_SCHUL_CODE)!=='9010516'||r.ATPT_OFCDC_SC_CODE!=='S10'))issue('SCHOOL_MISMATCH')
 const limited=Number(head?.head?.[0]?.list_total_count)>rows.length||(!process.env.NEIS_API_KEY&&rows.length===5)
 if(meal)return {limited,rows:rows.filter(r=>r.MLSV_YMD===today).map(r=>({name:clean(r.MMEAL_SC_NM),items:String(r.DDISH_NM||'').split(/<br\s*\/?>|\n/i).map(clean).filter(Boolean),cal:clean(r.CAL_INFO)}))}
 return {limited,rows:rows.filter(r=>/^\d{8}$/.test(r.AA_YMD)&&r.AA_YMD>=today&&r.AA_YMD<=until&&r.EVENT_NM).map(r=>({date:r.AA_YMD,title:clean(r.EVENT_NM)})).sort((a,b)=>a.date.localeCompare(b.date))}
}
module.exports=async function school(req,res){
 if(req.method!=='GET')return res.status(405).end()
 const now=Date.now(),result={checked:now,date:day(now),version:'8.2',keyConfigured:!!process.env.NEIS_API_KEY?.trim(),diagnostics:{}}
 const sources={meals:neis('mealServiceDietInfo',now),calendar:neis('SchoolSchedule',now)}
 for(const [k,id] of Object.entries(boards))sources[k]=load('https://gusan-h.gne.go.kr/gusan-h/na/ntt/selectNttList.do?bbsId='+id,false).then(posts)
 await Promise.all(Object.entries(sources).map(async([k,p])=>{try{
  result[k]=await p
  result.diagnostics[k]=(result[k].rows||result[k]).length?'OK':'NO_DATA'
 }catch(e){result[k]=null;result.diagnostics[k]=reason(e)}}))
 const ok=Object.keys(sources).some(k=>result[k]!==null)
 res.setHeader('Cache-Control',Object.values(result.diagnostics).every(v=>v==='OK'||v==='NO_DATA')?'public, max-age=0, s-maxage=300':'no-store')
 res.status(ok?200:503).json(result)
}
