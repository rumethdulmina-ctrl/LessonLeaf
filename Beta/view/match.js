// Compare against the student's selected catalogue, including their own
// saved lesson names. Ambiguous matches stay editable and uncommitted.
function suggestCourse(title,channel='',lock={}){
 const simplify=s=>String(s||'').normalize('NFKC').toLowerCase()
  .replace(/['’]s\b/g,'').replace(/[^\p{L}\p{N}\p{M}\u200c\u200d]+/gu,' ').trim()
 const terms=[
  [/තාපමිතිය|කැලරිමිතිය/g,'thermal physics heat capacity and calorimetry'],
  [/තාපය/g,'thermal physics'],
  [/වායු නියම|\bgas laws\b/g,'gaseous state of matter gas laws'],
  [/\bredox\b|ඔක්සිකරණ ඔක්සිහරණ/g,'redox equations by the half reaction method'],
  [/\balkenes?\b/g,'alkenes electrophilic addition'],
  [/\balkanes?\b/g,'alkanes free radical substitution'],
  [/\btime of flight\b/g,'time of flight height range'],
  [/\bshm\b|සරල අනුවර්තී චලිතය/g,'simple harmonic motion'],
  [/\btrig\b|ත්‍රිකෝණමිතිය/g,'trigonometry'],[/ලඝුගණක/g,'logarithms'],
  [/කාබනික රසායනය/g,'organic chemistry'],[/පරමාණුක ව්‍යුහය/g,'atomic structure'],
  [/යාන්ත්‍ර විද්‍යාව/g,'mechanics'],[/ප්‍රක්ෂිප්ත/g,'projectile motion'],
  [/වෘත්ත චලිතය/g,'circular motion'],[/අවකලනය/g,'differentiation'],
  [/අනුකලනය/g,'integration'],[/සම්භාවිතාව/g,'probability'],
  [/දෛශික/g,'vectors'],[/තරංග/g,'waves'],[/රසායනික සමතුලිතතාව/g,'chemical equilibrium'],
  [/\b(?:suvat|kinematics)\b/g,'equations of motion'],
  [/\b(?:ideal gas law|pv nrt)\b/g,'ideal gas equation'],
  [/\b(?:velocity time graphs?|vt graphs?)\b/g,'motion graphs'],
  [/\b(?:mcqs?|multiple choice)\b/g,'mcq practice'],
  [/\bpast papers?\b|පසුගිය විභාග/g,'past paper discussion']
 ]
 let raw=simplify(typeof recordingLabel==='function'?recordingLabel(title,false):title)
 for(const [from,to] of terms)raw=raw.replace(from,' '+to+' ')
 const text=simplify(raw),source=simplify(channel)
 const contains=(line,phrase)=>phrase&&(' '+line+' ').includes(' '+phrase+' ')
 const hints=[
  ['chem','chemistry','redox','රසායන විද්‍යාව','රසායන විද්යාව','வேதியியல்','இரசாயனவியல்'],
  ['physics','භෞතික විද්‍යාව','භෞතික විද්යාව','இயற்பியல்','பௌதிகவியல்'],
  ['pure maths','pure mathematics','pure math','ශුද්ධ ගණිතය','தூய கணிதம்'],
  ['applied maths','applied math','applied mathematics','ව්‍යවහාරික ගණිතය','பிரயோக கணிதம்'],
  ['bio','ජීව විද්‍යාව'],['agri science'],['information and communication technology'],
  ['engineering tech'],['biosystems tech','bio systems technology'],['sft'],
  ['accounts','ගිණුම්කරණය'],['business study'],['econ','ආර්ථික විද්‍යාව']
 ]
 const names=subjects.map((name,i)=>[name,...(hints[i]||[])].map(simplify))
 const explicit=line=>names.flatMap((a,i)=>a.some(n=>contains(line,n))?[i]:[])
 const exact=explicit(text)
 const maths=/\b(?:combined|combo) math|සංයුක්ත ගණිතය|இணைந்த கணிதம்/.test(text)
 const creator=explicit(source)
 const ids=subjectOrder()
 if(!exact.length&&maths)exact.push(2,3)
 if(lock.s===undefined&&exact.length&&!exact.some(i=>ids.includes(i)))return {outside:exact.map(i=>subjects[i]).join(' / ')}
 const options=ids.filter(i=>lock.s!==undefined?i===lock.s:!exact.length||exact.includes(i))
 const unitNumber=Number(text.match(/(?:\bunit|\bchapter|ඒකකය)\s*0*(\d{1,2})\b/)?.[1]||0)
 const lessonNumber=Number(text.match(/\blesson\s*0*(\d{1,2})\b/)?.[1]||0)
 const ignore=new Set('i a an at and or of for in on to with by is the as its from other class using practice theory discussion lessons lesson principles basic physics chemistry maths biology combined applied pure mathematics seminar free equations equation first revision unit paper 2026 2027 2028 part number'.split(' '))
 const words=v=>[...new Set(simplify(v).split(' ').filter(x=>x.length>=2&&!ignore.has(x)&&!/^\d+$/.test(x)).map(x=>x.length>4&&!x.endsWith('ss')?x.replace(/s$/,''):x))]
 const q=new Set(words(text))
 const score=v=>{
  const keys=words(v)
  if(!keys.length)return 0
  const match=keys.filter(x=>q.has(x))
  if(!match.length)return 0
  const specificity=match.reduce((s,x)=>s+(x.length>=7?4:x.length>=5?2.6:1.6),0)
  return specificity+5*match.length/keys.length+(keys.length>1&&keys[0]===match[0]&&keys[0].length>=5?1.25:0)+(contains(text,simplify(v))?5:0)
 }
 const candidates=[]
 for(const s of options){
  const grouped=new Map(catalogue(s).map(([key,...lesson])=>[key,new Set(lesson)]))
  for(const r of db)if(r.s===s){
   if(!grouped.has(r.unit))grouped.set(r.unit,new Set())
   if(r.lesson)grouped.get(r.unit).add(r.lesson)
  }
  for(const [unit,lessons] of grouped){
   if(lock.unit&&unit!==lock.unit)continue
   const numbered=unitNumber&&Number(unit.match(/^Unit (\d+)/)?.[1])===unitNumber
   const unitScore=score(unit.replace(/^Unit \d+ · /,''))+(numbered?10:0)
   let best=0,next=0,lesson='',i=0
   for(const topic of lessons){
    i++
    const value=score(topic)+(numbered&&lessonNumber===i?7:0)
    if(value>best){next=best;best=value;lesson=topic}
    else next=Math.max(next,value)
   }
   const specific=best>=5.2&&best-next>=.7
   const weight=unitScore+best+(creator.includes(s)?3:0)
   candidates.push({s,unit,lesson:specific?lesson:'',weight,evidence:unitScore+best,unitScore})
  }
 }
 candidates.sort((a,b)=>b.weight-a.weight)
 const first=candidates[0]
 if(!first)return {}
 const second=candidates[1]
 const clear=!second||first.weight-second.weight>=1.25
 const only=options.length===1
 const certain=first.evidence>=5.2&&clear
 const sameSubject=candidates.every(v=>v.s===first.s||v.weight<first.weight-1.25)
 const s=only||certain||first.evidence>=5.2&&sameSubject?first.s:undefined
 if(!certain&&!lock.unit)return {s:s??(creator.length===1&&options.includes(creator[0])?creator[0]:undefined)}
 if(s===undefined)return {}
 return {s,unit:first.unit,lesson:first.lesson}
}
