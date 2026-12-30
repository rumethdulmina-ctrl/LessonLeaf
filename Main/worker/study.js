async function study(db,owner,url,input){
 const now=Math.floor(Date.now()/1000)
 // A scoped first launch may enroll only a new library. An existing row
 // with a NULL alias is a privacy choice, including on another device.
 if(input?.op==='initialize'){
  const alias='Leaf '+crypto.randomUUID().slice(0,8).toUpperCase()
  const change=await db.prepare(`INSERT OR IGNORE INTO study_clock(owner,alias,share_total)
   SELECT account,?,1 FROM (SELECT ? AS account)
   WHERE NOT EXISTS(SELECT 1 FROM study_clock WHERE owner=account)
    AND NOT EXISTS(SELECT 1 FROM study_days WHERE owner=account)
    AND NOT EXISTS(SELECT 1 FROM video_days WHERE owner=account)
    AND NOT EXISTS(SELECT 1 FROM recordings WHERE owner=account)
    AND NOT EXISTS(SELECT 1 FROM dashboard_settings WHERE owner=account)
    AND NOT EXISTS(SELECT 1 FROM course_profile WHERE owner=account)
    AND NOT EXISTS(SELECT 1 FROM chat_people WHERE owner=account)`).bind(alias,owner).run()
  return reply({joined:change.meta.changes===1?alias:null})
 }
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
 const friends=url.searchParams.get('group')==='friends'
 const metric=url.searchParams.get('metric')==='study'?'study':'watch'
 const search=(url.searchParams.get('q')||'').trim().slice(0,36)
 const offset=Math.max(0,Math.min(100000,parseInt(url.searchParams.get('offset'),10)||0))
 if(input!==undefined){
  if(input?.op==='visibility'&&typeof input.show==='boolean'){
   await db.prepare(`INSERT INTO study_clock(owner,alias,share_total) VALUES(?,?,0)
    ON CONFLICT(owner) DO UPDATE SET alias=CASE WHEN excluded.alias IS NULL THEN NULL ELSE coalesce(study_clock.alias,excluded.alias) END,
    invite_ref=CASE WHEN excluded.alias IS NULL THEN NULL ELSE study_clock.invite_ref END,
    share_total=CASE WHEN excluded.alias IS NULL THEN 0 ELSE study_clock.share_total END`)
    .bind(owner,input.show?'Leaf '+crypto.randomUUID().slice(0,8).toUpperCase():null).run()
  }else if(input?.op==='totalVisibility'&&typeof input.show==='boolean'){
   const updated=await db.prepare('UPDATE study_clock SET share_total=? WHERE owner=? AND alias IS NOT NULL').bind(input.show?1:0,owner).run()
   if(!updated.meta.changes)return reply({message:'Join the leaderboard first.'},409)
  }else if(input?.op==='friendRequests'&&typeof input.show==='boolean'){
   if(input.show)await db.prepare(`INSERT INTO chat_people(owner,code)
    SELECT owner,upper(hex(randomblob(8))) FROM study_clock WHERE owner=? AND alias IS NOT NULL
    ON CONFLICT(owner) DO NOTHING`).bind(owner).run()
   const change=await db.prepare('UPDATE study_clock SET invite_ref=? WHERE owner=? AND alias IS NOT NULL').bind(input.show?crypto.randomUUID():null,owner).run()
   if(!change.meta.changes)return reply({message:'Join the leaderboard first.'},409)
  }else if(input?.op==='nickname'&&typeof input.name==='string'){
   const name=input.name.normalize('NFKC').trim().replace(/ +/g,' ')
   if(!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _-]{1,23}$/u.test(name)||/^leaf [a-f0-9]{8}$/i.test(name))return reply({message:'Use 2–24 letters or numbers, spaces, underscores or hyphens.'},400)
   try{
    const change=await db.prepare('UPDATE study_clock SET alias=?,invite_ref=CASE WHEN invite_ref IS NOT NULL THEN ? END WHERE owner=? AND alias IS NOT NULL AND NOT EXISTS(SELECT 1 FROM study_clock WHERE alias=? COLLATE NOCASE AND owner<>?)').bind(name,crypto.randomUUID(),owner,name,owner).run()
    if(!change.meta.changes)return reply({message:'Join the leaderboard or choose another nickname.'},409)
   }catch{return reply({message:'That nickname is taken.'},409)}
  }else return reply({},400)
 }
 const today=Math.floor((now+19800)/86400)
 const local=new Date(today*86400000)
 const from={today,week:today-(local.getUTCDay()+6)%7,month:today-local.getUTCDate()+1,year:Date.UTC(local.getUTCFullYear(),0,1)/86400000}[period]
 // Aggregate each source independently to avoid multiplying days by recordings.
 // Never send another account's identifiers, invite codes, or unshared times.
 const {results}=await db.prepare(`WITH
 viewer AS (SELECT ? AS who,? AS starts,? AS ends,? AS total,? AS friends),
 peers AS (SELECT CASE WHEN p.sender=v.who THEN p.receiver ELSE p.sender END AS peer,p.status
   FROM chat_pairs p,viewer v WHERE v.who IN (p.receiver,p.sender)),
 watching AS (SELECT d.owner,CAST(sum(d.millis)/1000 AS INTEGER) AS seconds FROM video_days d,viewer v
   WHERE d.day BETWEEN v.starts AND v.ends GROUP BY d.owner),
 studying AS (SELECT d.owner,sum(d.seconds) AS seconds FROM study_days d,viewer v
   WHERE d.day BETWEEN v.starts AND v.ends GROUP BY d.owner),
 totals AS (SELECT c.alias,c.owner=v.who AS mine,coalesce(p.status='accepted',0) AS friend,
   CASE WHEN p.status IS NULL THEN c.invite_ref END AS inviteRef,
   c.share_total,coalesce(w.seconds,0) AS watched,max(coalesce(w.seconds,0),coalesce(s.seconds,0)) AS studied,
   c.alias IS NOT NULL AND (v.total=0 OR c.share_total=1) AS sharing,v.total
   FROM study_clock c CROSS JOIN viewer v LEFT JOIN watching w ON w.owner=c.owner
   LEFT JOIN studying s ON s.owner=c.owner LEFT JOIN peers p ON p.peer=c.owner
   WHERE c.owner=v.who OR (c.alias IS NOT NULL AND (v.total=0 OR c.share_total=1)
    AND coalesce(p.status,'')<>'blocked' AND (v.friends=0 OR p.status='accepted'))),
 scores AS (SELECT *,CASE WHEN total=1 THEN studied ELSE watched END AS seconds FROM totals),
 board AS (SELECT alias,mine,friend,inviteRef,seconds,CASE WHEN seconds>0 THEN rank() OVER(ORDER BY seconds DESC) END AS place
   FROM scores WHERE sharing=1),
 page AS (SELECT * FROM board WHERE instr(lower(alias),lower(?))>0 ORDER BY seconds DESC,alias LIMIT 51 OFFSET ?)
 SELECT alias,mine,friend,inviteRef,seconds,place,0 AS selfRow,NULL AS totalShared,NULL AS personal FROM page
 UNION ALL SELECT alias,1,0,inviteRef,seconds,(SELECT place FROM board WHERE mine=1),1,share_total,studied FROM scores WHERE mine=1
 ORDER BY seconds DESC,alias`).bind(owner,from,today,metric==='study'?1:0,friends?1:0,search,offset).all()
 const own=results.find(r=>r.selfRow)
 const me={alias:own?.alias||null,seconds:own?.seconds||0,place:own?.place||null,totalShared:!!own?.totalShared,openToRequests:!!own?.inviteRef}
 if(!input&&url.searchParams.get('summary')==='1')return reply({me:{seconds:me.seconds,place:me.place,totalShared:me.totalShared,alias:!!me.alias}})
 const list=results.filter(r=>!r.selfRow)
 const rows=list.slice(0,50).map(({alias,seconds,place,mine,friend,inviteRef})=>({alias,seconds,place,mine,friend:!!friend,...(!mine&&inviteRef?{inviteRef}:{})}))
 return reply({period,metric,me,rows,privateStudy:own?.personal||0,more:list.length>50})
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
