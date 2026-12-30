async function study(db,owner,url,input){
 const now=Math.floor(Date.now()/1000)
 if(input?.op==='watch')return countPlayback(db,owner,input)
 if(input?.op==='pulse'){
  const remain=input.seconds
  if(!Number.isInteger(remain)||remain<0||remain>90)return reply({},400)
  await db.prepare(`INSERT INTO study_clock(owner,stamp,deadline) VALUES (?,?,?)
   ON CONFLICT(owner) DO UPDATE SET stamp=excluded.stamp,deadline=excluded.deadline
   WHERE excluded.stamp>=study_clock.stamp`).bind(owner,now,now+remain).run()
  return reply({ok:true})
 }
 const period=url.searchParams.get('period')||'today'
 if(!['today','week','month','year'].includes(period))return reply({},400)
 if(input!==undefined){
  if(input?.op!=='visibility'||typeof input.show!=='boolean')return reply({},400)
  // Hiding removes the alias. Opting back in creates a new one.
  await db.prepare(`INSERT INTO study_clock(owner,alias) VALUES(?,?)
    ON CONFLICT(owner) DO UPDATE SET alias=CASE WHEN excluded.alias IS NULL THEN NULL ELSE coalesce(study_clock.alias,excluded.alias) END`)
   .bind(owner,input.show?'Leaf '+crypto.randomUUID().slice(0,8).toUpperCase():null).run()
 }
 const today=Math.floor((now+19800)/86400)
 const local=new Date(today*86400000)
 const from={today,week:today-(local.getUTCDay()+6)%7,
  month:today-local.getUTCDate()+1,year:Date.UTC(local.getUTCFullYear(),0,1)/86400000}[period]
 const {results}=await db.prepare(`WITH totals AS (
  SELECT c.owner,c.alias,CAST(coalesce(sum(d.millis),0)/1000 AS INTEGER) AS seconds
  FROM study_clock c LEFT JOIN video_days d ON d.owner=c.owner AND d.day BETWEEN ? AND ?
  WHERE c.alias IS NOT NULL OR c.owner=? GROUP BY c.owner
 ), board AS (
  SELECT owner,alias,seconds,rank() OVER (ORDER BY seconds DESC) AS place
  FROM totals WHERE alias IS NOT NULL AND seconds>0
 )
 SELECT alias,seconds,place,owner=? AS mine FROM board WHERE place<=100 OR owner=?
 UNION ALL SELECT alias,seconds,NULL,1 FROM totals WHERE owner=? AND (alias IS NULL OR seconds=0)
 ORDER BY place,alias`).bind(from,today,owner,owner,owner,owner).all()
 const me=results.find(x=>x.mine)||{alias:null,seconds:0,place:null}
 const privateStudy=(await db.prepare('SELECT coalesce(sum(seconds),0) AS seconds FROM study_days WHERE owner=? AND day BETWEEN ? AND ?').bind(owner,from,today).all()).results[0].seconds
 return reply({period,me,privateStudy,rows:results.filter(x=>x.place!==null).slice(0,100)})
}

async function subjectProfile(db,owner){
 const r=(await db.prepare('SELECT rev,stream,subjects FROM course_profile WHERE owner=?').bind(owner).all()).results[0]
 return r?{rev:r.rev,stream:r.stream,ids:JSON.parse(r.subjects)}:baseProfile
}
async function setProfile(db,owner,p){
 if(!validProfile(p)||!Number.isSafeInteger(p.rev)||p.rev<0)return reply({message:'Choose a stream and one to eight subjects.'},400)
 const ids=JSON.stringify(p.ids)
 const q=p.rev?db.prepare('UPDATE course_profile SET rev=rev+1,stream=?,subjects=? WHERE owner=? AND rev=?').bind(p.stream,ids,owner,p.rev):
 db.prepare('INSERT INTO course_profile(owner,stream,subjects,rev) VALUES(?,?,?,1) ON CONFLICT(owner) DO NOTHING').bind(owner,p.stream,ids)
 if((await q.run()).meta.changes!==1)return conflict()
 return reply({profile:{stream:p.stream,ids:p.ids,rev:p.rev+1}})
}

async function countPlayback(db,owner,input){
 const {id,y,token,seq,elapsed,active}=input
 if(!requestId(id)||!requestId(token)||typeof y!=='string'||!/^[\w-]{11}$/.test(y)||
    typeof active!=='boolean'||!Number.isSafeInteger(seq)||seq<1||
    !Number.isSafeInteger(elapsed)||elapsed<0||elapsed>604800000)return reply({},400)
 const now=Date.now()
 const result=await db.prepare(`INSERT INTO video_clock(owner,recording,token,seq,stamp,elapsed,active)
  SELECT owner,id,?,?,?,?,? FROM recordings WHERE owner=? AND id=? AND json_extract(body,'$.y')=?
  ON CONFLICT(owner) DO UPDATE SET recording=excluded.recording,token=excluded.token,seq=excluded.seq,
   stamp=excluded.stamp,elapsed=excluded.elapsed,active=excluded.active
  WHERE excluded.stamp>=video_clock.stamp AND (
    (excluded.token=video_clock.token AND excluded.recording=video_clock.recording
      AND excluded.seq>video_clock.seq AND excluded.elapsed>=video_clock.elapsed)
    OR (excluded.token<>video_clock.token AND excluded.active=1 AND
         (video_clock.active=0 OR excluded.stamp-video_clock.stamp>30000))
  )`).bind(token,seq,now,elapsed,active?1:0,owner,id,y).run()
 const row=(await db.prepare('SELECT coalesce(sum(millis),0) AS ms FROM video_days WHERE owner=? AND recording=?').bind(owner,id).all()).results[0]
 return reply({counted:result.meta.changes===1,millis:row.ms})
}
