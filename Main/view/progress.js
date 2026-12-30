// A private Monday–Sunday report uses the same Sri Lanka day boundary as Rankings.
let studyPlan={rev:0,sources:[],goal:0},report=null,hasVideoSearch=false
function syncReport(p,w,enabled){
 const changed=p&&studyPlan.rev!==p.rev||JSON.stringify(report)!==JSON.stringify(w)
 if(p)studyPlan=p
 report=w||null
 hasVideoSearch=!!enabled
 return changed
}
async function changePlan(patch){
 const data={...studyPlan,...patch}
 if(demo)studyPlan={...data,rev:data.rev+1}
 else studyPlan=(await request(data,'/api/plan')).plan
}
const dayNames=['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
function currentReport(){
 return demo?{index:4,days:[1800,2700,0,4200,1200,0,0]}:report||{index:0,days:[0,0,0,0,0,0,0]}
}
function studyLabel(s){
 if(s>0&&s<60)return '<1 min'
 const hours=Math.floor(s/3600),m=Math.floor(s/60)%60
 return hours?hours+'h'+(m?' '+m+'m':''):m+' min'
}
function weekStrip(){
 const {days,index}=currentReport(),total=days.reduce((a,b)=>a+b,0),max=Math.max(60,...days)
 const resume=db.filter(x=>x.t&&!x.done)
 const target=studyPlan.goal*60
 return `<div class="weekStrip">
 <button class="weekReport" onclick="openWeek()" aria-label="This week · ${studyLabel(total)} watched. View daily totals or set a goal.">
 <span class=weekCopy><span>${icon('calendar-days',16)} This week</span><strong>${studyLabel(total)}</strong>
 <small>${target?total>=target?'Goal reached':studyLabel(target-total)+' to goal':'Set a goal'}</small></span>
 <span aria-hidden="true" class=weekBars>${days.map((s,i)=>`<span class="${i===index?'today':''}"><i><b style="height:${s?Math.max(7,100*s/max):0}%"></b></i>${dayNames[i][0]}</span>`).join('')}</span>
 </button><button class=resumeList onclick="openQueue()"><span>${icon('circle-play',18)} ${resume.length?'Resume':'Unfinished'}</span><b>${resume.length||db.filter(x=>!x.done).length}</b><small>recordings</small></button></div>`
}
function openWeek(){
 if(box.open||writing)return
 const {index,days}=currentReport(),total=days.reduce((a,b)=>a+b,0)
 const target=studyPlan.goal*60,max=Math.max(60,...days)
 box.className='planDialog'
 box.innerHTML=`${topbar('My study week')}<div class=reportTotal><div><strong>${studyLabel(total)}</strong><span>watched in LessonLeaf</span></div>
 <b>${days.filter(Boolean).length} active days</b></div>
 ${target?`<div class=goalTrack><div style="width:${Math.min(100,total*100/target)}%"></div></div><p>${Math.floor(total*100/target)}% of your ${studyLabel(target)} weekly goal</p>`:''}
 <div class=dayChart>${days.map((n,i)=>`<div class="${i===index?'currentDay':''}"><strong>${dayNames[i]}</strong><i><span style="width:${n?Math.max(2,n*100/max):0}%"></span></i><span>${i>index?'—':studyLabel(n)}</span></div>`).join('')}</div>
 <p>Monday to Sunday in Sri Lanka. Only saved video playback counts. Your goal and daily breakdown stay private.</p>
 <form id=goalForm><label>Weekly watch goal in minutes<input id=goalMinutes type=number inputmode=numeric placeholder="For example, 300" min=0 max=10080 value="${studyPlan.goal||''}"></label>
 <div id=problem role=alert></div><div class=fields>${target?'<button type=button class=minor id=clearGoal>Remove goal</button>':''}<button class=primary>Save goal</button></div></form>`
 box.showModal()
 const form=$('goalForm')
 if($('clearGoal'))$('clearGoal').onclick=()=>{$('goalMinutes').value='';form.requestSubmit()}
 form.onsubmit=async e=>{
  e.preventDefault()
  if(writing)return
  const goal=Number($('goalMinutes').value)
  if(!Number.isInteger(goal)||goal<0||goal>10080)return
  writing++
  try{
   await changePlan({goal})
   box.close();box.innerHTML='';render()
   say(goal?'Weekly goal saved':'Weekly goal removed')
  }catch(e){$('problem').textContent=e.message}
  finally{writing--}
 }
}
function openQueue(){
 if(box.open||writing)return
 box.className='planDialog'
 box.innerHTML=`${topbar('Pick up a recording')}
 <div class=queueOptions><label>Subject<select id=queueSub>${[-1,...subjectOrder()].map(i=>option(String(i),'-1',i===-1?'All subjects':lessonLabel(subjects[i]))).join('')}</select></label>
 <label>Time left<select id=queueTime><option value=0>Any length</option>${[10,20,30,60].map(n=>'<option value="'+n+'">Up to '+n+' min</option>').join('')}</select></label></div>
 <div class=queueTabs><button data-scope="resume">In progress</button><button data-scope="all">All unfinished</button></div>
 <div id=queueResults></div>`
 box.showModal()
 let resume=db.some(r=>!r.done&&r.t)
 const show=()=>{
  for(const b of box.querySelectorAll('[data-scope]')){
   b.setAttribute('aria-pressed',String((b.dataset.scope==='resume')===resume))
   b.onclick=()=>{resume=b.dataset.scope==='resume';show()}
  }
  const limit=Number($('queueTime').value)*60,s=Number($('queueSub').value)
  const rows=db.filter(x=>!x.done&&(!resume||x.t)&&(s<0||s===x.s)&&(!limit||x.d&&x.d-x.t<=limit))
  rows.sort((a,b)=>limit?(a.d-a.t)-(b.d-b.t):b.at-a.at)
  $('queueResults').innerHTML=(limit?'<p>Shortest first. Only recordings with known durations are shown.</p>':'')+
  (rows.map(r=>`<button class=queueItem onclick="watch('${r.id}')" style="${theme(r.s)}"><span>${icon('play',17,true)}</span><div><small>${lessonLabel(subjects[r.s])} · ${esc(lessonLabel(r.lesson||r.unit))}</small><b>${esc(recordingLabel(r.title))}</b><span>${r.t?'Resume at '+clock(r.t):'Not started'}${r.d?' · '+clock(r.d-r.t)+' left':''}</span></div></button>`).join('')||'<p>No unfinished recordings match these filters.</p>')
 }
 $('queueTime').onchange=$('queueSub').onchange=show
 show()
}
function setupMarkers(){
 const input=$('notes'),add=$('addMarker'),group=$('noteMarkers')
 if(!editor?.y||!input?.addEventListener||!add||!group)return
 function refresh(){
  const stamps=[]
  for(const hit of input.value.matchAll(/(?:^|\n)\s*\[(\d{1,3}:[0-5]\d(?::[0-5]\d)?)\]/g)){
   let n
   try{n=secs(hit[1])}catch{continue}
   if(!stamps.includes(n))stamps.push(n)
   if(stamps.length>=100)break
  }
  group.innerHTML=stamps.map(n=>`<button type=button data-sec="${n}" aria-label="Jump to ${clock(n)}">${icon('play',13,true)}${clock(n)}</button>`).join('')
 }
 group.onclick=e=>{
  const b=e.target.closest('button[data-sec]')
  if(!b||!editor)return
  const n=+b.dataset.sec
  if(editor.d&&n>editor.d){$('problem').textContent='This timestamp is after the end of this recording.';return}
  editor.t=n;editor.at=Date.now();editor.done=!!editor.d&&n===editor.d
  $('problem').textContent='';seek()
  $('movie')?.scrollIntoView?.({block:'nearest'})
 }
 add.onclick=()=>{
  if(playing)readPlayer(currentPlayer)
  const suffix=(input.value&& !input.value.endsWith('\n')?'\n':'')+'['+clock(editor.t)+'] '
  if(input.value.length+suffix.length>12000){$('problem').textContent='Your notes are full.';return}
  input.value+=suffix;refresh();input.focus();input.setSelectionRange(input.value.length,input.value.length);input.scrollTop=input.scrollHeight
 }
 input.addEventListener('input',refresh)
 refresh()
}
