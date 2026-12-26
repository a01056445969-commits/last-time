// Vercel Node function. Fixed public sources only. No account data or caller-supplied URLs.
'use strict'
const boards={notice:'209744&mi=230303',club:'210332&mi=230990',council:'232117&mi=253077'}
const day=(ms,n=0)=>new Date(ms+(9+24*n)*3600000).toISOString().slice(0,10).replace(/-/g,'')
const clean=s=>String(s??'').slice(0,2500).replace(/<[^>]*>/g,' ').replace(/&(amp|quot|lt|gt|nbsp|#39);/g,(_,k)=>({amp:'&',quot:'"',lt:'<',gt:'>',nbsp:' ','#39':"'"}[k])).replace(/\s+/g,' ').trim().slice(0,180)
async function load(url,json){
 const r=await fetch(url,{signal:AbortSignal.timeout(5000),redirect:'error',headers:{accept:json?'application/json':'text/html'}})
 if(!r.ok)throw Error('source')
 if(+r.headers?.get('content-length')>2000000)throw Error('size')
 return json?r.json():r.text()
}
function posts(html){
 const result=[]
 for(const row of html.slice(0,1600000).matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)){
  const cells=[...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td\s*>/gi)].map(m=>m[1])
  const date=cells.map(clean).find(v=>/^20\d\d[./-]\d{1,2}[./-]\d{1,2}\.?$/.test(v))
  const link=cells[1]?.match(/<a\b[^>]*>([\s\S]*?)<\/a\s*>/i)
  if(!date||!link)continue
  const title=clean(link[1])
  if(title&&!result.some(v=>v.title===title))result.push({date,title})
  if(result.length>=5)break
 }
 if(!result.length&&!/등록된 (게시물|게시글|자료)이 없습니다/.test(html))throw Error('format')
 return result
}
async function neis(type,now){
 const meal=type==='mealServiceDietInfo',today=day(now),until=day(now,13)
 const args=new URLSearchParams({Type:'json',ATPT_OFCDC_SC_CODE:'S10',SD_SCHUL_CODE:'9010516',pIndex:'1',pSize:'100',
  ...meal?{MLSV_YMD:today}:{AA_FROM_YMD:today,AA_TO_YMD:until}})
 if(process.env.NEIS_API_KEY)args.set('KEY',process.env.NEIS_API_KEY)
 const data=await load('https://open.neis.go.kr/hub/'+type+'?'+args,true)
 if(data.RESULT?.CODE==='INFO-200')return {rows:[],limited:false}
 const [head,body]=data[type]||[],rows=body?.row
 if(!Array.isArray(rows)||rows.some(r=>r.SCHUL_NM!=='구산고등학교'||String(r.SD_SCHUL_CODE)!=='9010516'||r.ATPT_OFCDC_SC_CODE!=='S10'))throw Error('school')
 const limited=Number(head?.head?.[0]?.list_total_count)>rows.length||(!process.env.NEIS_API_KEY&&rows.length===5)
 if(meal)return {limited,rows:rows.filter(r=>r.MLSV_YMD===today).map(r=>({name:clean(r.MMEAL_SC_NM),items:String(r.DDISH_NM||'').split(/<br\s*\/?>|\n/i).map(clean).filter(Boolean),cal:clean(r.CAL_INFO)}))}
 return {limited,rows:rows.filter(r=>/^\d{8}$/.test(r.AA_YMD)&&r.AA_YMD>=today&&r.AA_YMD<=until&&r.EVENT_NM).map(r=>({date:r.AA_YMD,title:clean(r.EVENT_NM)})).sort((a,b)=>a.date.localeCompare(b.date))}
}
module.exports=async function school(req,res){
 if(req.method!=='GET')return res.status(405).end()
 const now=Date.now(),result={checked:now,date:day(now)}
 const sources={meals:neis('mealServiceDietInfo',now),calendar:neis('SchoolSchedule',now)}
 for(const [k,id] of Object.entries(boards))sources[k]=load('https://gusan-h.gne.go.kr/gusan-h/na/ntt/selectNttList.do?bbsId='+id,false).then(posts)
 await Promise.all(Object.entries(sources).map(async([k,p])=>{try{result[k]=await p}catch{result[k]=null}}))
 const ok=Object.keys(sources).some(k=>result[k]!==null)
 res.setHeader('Cache-Control',ok?'public, max-age=0, s-maxage=300':'no-store')
 res.status(ok?200:503).json(result)
}
