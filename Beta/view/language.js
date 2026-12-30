// Course values, library keys and typed fields stay in their original form.
// Normalise Sinhala joiners only in the matching keys, never in displayed text.
let sinhala=false
const studyKey=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/[\u200b-\u200d\ufeff]/g,'').replace(/[–—−]/g,'-').replace(/\s+/g,' ').trim()
const siIndex=new Map(),enIndex=new Map()
function groupLabel(lesson){
 return lesson?lessonLabel(lesson):sinhala?'ඒකකයේ පටිගත කිරීම්':'Unit recordings'
}
const courseAliases=new Map([
 ['Thermal physics','Heat තාපය'],
 ['Heat capacity and calorimetry','තාපමිතිය කැලරිමිතිය'],
 ['Gaseous state of matter','Gas laws වායු නියම'],
 ['Redox equations by the half-reaction method','Redox රෙඩොක්ස් ඔක්සිකරණ ඔක්සිහරණ'],
 ['Chemistry of s, p and d block elements','Inorganic chemistry අකාබනික රසායනය'],
 ['Electrostatic field','විද්‍යුත් ක්ෂේත්‍ර'],
 ['Simple harmonic motion','SHM සරල අනුවර්තී චලිතය'],
 ['Binomial theorem','Binomial expansion ද්විපද ප්‍රසාරණය'],
 ['Relative velocity and bearings','සාපේක්ෂ ප්‍රවේගය'],
 ['Displacement–time and velocity–time graphs','V-T graphs ප්‍රවේග කාල ප්‍රස්තාර']
])
for(const [en,si] of siLabels){
 siIndex.set(studyKey(en),si)
 if(!enIndex.has(studyKey(si)))enIndex.set(studyKey(si),en)
}
for(const [si,en] of [['රෙඩොක්ස්','Redox'],['රසායනික ගණනය කිරීම්','Chemical calculations'],['ගුරුත්වාකර්ෂණ ක්ෂේත්‍ර','Gravitational field'],['සමතුලිතතාවය','Equilibrium'],['අවකලන','Differentiation'],['සරල රේඛාව','Straight lines'],['වායු නියම','Gas laws'],['ත්‍රිකෝණමිතිය','Trigonometry'],['වෘත්තය','Circles'],['ගෝල ගැටුම්','Collisions'],['අසමානතා','Inequalities']])enIndex.set(studyKey(si),en)
function studyLangKey(){return 'leaf-syllabus-'+(libraryScope||'offline')}
function loadStudyLang(){
 try{sinhala=localStorage.getItem(studyLangKey())==='si'}catch{}
 document.body.dataset.syllabus=sinhala?'si':'en'
}
function languageButtons(){
 return `<div class=studyLang role=group aria-label="Syllabus and recording language"><span>Syllabus</span><button type=button aria-pressed="${!sinhala}" onclick="studyLanguage(false,this)">English</button><button lang=si type=button aria-pressed="${sinhala}" onclick="studyLanguage(true,this)">සිංහල</button></div>`
}
function studyLanguage(si,node){
 if(si===sinhala)return
 sinhala=si
 if(typeof cacheLibrary==='function')cacheLibrary()
 try{localStorage.setItem(studyLangKey(),si?'si':'en')}catch{}
 document.body.dataset.syllabus=si?'si':'en'
 const inFinder=node.closest('#finder'),inSyllabus=node.closest('.catalog')
 render()
 if(inFinder){
  node.closest('.studyLang').outerHTML=languageButtons()
  inFinder.onstudyLanguage?.()
 }else if(inSyllabus){
  const s=Number(box.querySelector('.seg [aria-pressed="true"]').id.slice(4))
  const term=$('topicFind').value,unit=$('areaUnit').value
  box.close();browse(s);browseArea(s,unit)
  $('topicFind').value=term;$('topicFind').oninput()
 }else if(phoneClient&&box.open&&box.classList.contains('phoneSettings')){
  box.close();phoneSettings()
 }
}
function lessonLabel(value,si=sinhala){
 const original=String(value??'')
 const translated=(si?siIndex:enIndex).get(studyKey(original))
 if(translated)return translated
 const unit=original.match(/^(?:Unit|ඒකකය) (\d+) · (.+)$/i)
 if(unit)return (si?'ඒකකය ':'Unit ')+unit[1]+' · '+lessonLabel(unit[2],si)
 const numbered=original.match(/^(Recording|Day|Part|Link|Lesson|පටිගත කිරීම|දිනය|කොටස|සබැඳිය|පාඩම)\s*(\d+)$/i)
 if(numbered){
  const en=['Recording','Day','Part','Link','Lesson'],local=['පටිගත කිරීම','දිනය','කොටස','සබැඳිය','පාඩම']
  return (si?local:en)[[...en,...local].findIndex(v=>studyKey(v)===studyKey(numbered[1]))%5]+' '+numbered[2]
 }
 return original
}
// Find known course phrases inside mixed-language recording titles. Unknown
// words (including teachers' names) and the original editable title survive.
function recordingLabel(value,si=sinhala){
 const raw=String(value||'')
 const whole=lessonLabel(raw,si)
 if(whole!==raw)return whole
 if(!si&&!/[\u0d80-\u0dff]/.test(raw))return raw
 return raw.split(/(\s+[·|—–-]\s+|\s*[|·]\s*)/).map(part=>{
  const direct=lessonLabel(part,si)
  if(direct!==part)return direct
  const tokens=part.split(/(\s+)/)
  for(let start=0;start<tokens.length;start+=2){
   if(!tokens[start])continue
   for(let end=Math.min(start+19,tokens.length);end>start;end-=2){
    const span=tokens.slice(start,end).join(''),mapped=lessonLabel(span,si)
    if(mapped===span||/^(?:other|english|sinhala|practice|sql|light|art|history|power|production|design)$/i.test(span))continue
    tokens.splice(start,end-start,mapped);break
   }
  }
  return tokens.join('')
 }).join('')
}
function studyTerms(v){
 const key=String(v??'').replace(/^Unit \d+ · /,'')
 const si=lessonLabel(v,true),en=lessonLabel(v,false)
 const extra=courseAliases.get(key)||''
 if(si!==v||en!==v)return [v,si,en,extra].join(' ')
 return [v,recordingLabel(v,true),recordingLabel(v,false),extra].join(' ')
}
function studySearch(fields,q){
 const needle=studyKey(q)
 if(!needle)return true
 const original=fields.join(' ')
 if(studyKey(original).includes(needle))return true
 const haystack=studyKey(fields.map(studyTerms).join(' '))
 return needle.split(' ').every(t=>haystack.includes(t))
}
function libraryMatch(record,q){
 return studyKey(record.note).includes(studyKey(q))||studySearch([record.title,record.lesson,record.unit,subjects[record.s],branches[record.s]],q)
}
