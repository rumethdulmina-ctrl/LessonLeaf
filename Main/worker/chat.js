// Account IDs and contact codes are separate. Resolve the latter privately,
// and authorize membership and acceptance on each message read and write.
async function chat(db,owner,url,p){
 const now=Date.now()
 const denied=()=>reply({message:'This conversation is unavailable.'},403)
 const one=async(q,...args)=>(await db.prepare(q).bind(...args).all()).results[0]
 const change=async(q,...args)=>(await db.prepare(q).bind(...args).run()).meta.changes
 if(p===undefined){
  const id=url.searchParams.get('id')
  if(id!==null){
   if(!requestId(id))return denied()
   const pair=await one("SELECT id FROM chat_pairs WHERE id=? AND status='accepted' AND ? IN (sender,receiver)",id,owner)
   if(!pair)return denied()
   const before=Number(url.searchParams.get('before'))||Number.MAX_SAFE_INTEGER
   if(!Number.isSafeInteger(before)||before<1)return reply({},400)
   const {results}=await db.prepare(`SELECT m.n,m.author=? AS mine,m.body,m.created FROM chat_messages m
    JOIN chat_pairs c ON m.channel=c.id
    WHERE c.id=? AND c.status='accepted' AND ? IN (c.sender,c.receiver) AND m.n<?
    ORDER BY m.n DESC LIMIT 61`).bind(owner,id,owner,before).all()
   return reply({messages:results.slice(0,60).reverse(),older:results.length>60})
  }
  const self=await one('SELECT code FROM chat_people WHERE owner=?',owner)
  if(!self)return reply({code:null,contacts:[]})
  const {results}=await db.prepare(`SELECT c.id,c.sender=? AS outgoing,c.status,
   substr(other.code,1,6) AS alias,CASE WHEN c.status='accepted' OR (c.sender=other.owner AND sc.invite_ref IS NOT NULL) THEN sc.alias END AS nickname,c.updated FROM chat_pairs c
   JOIN chat_people other ON other.owner=CASE WHEN c.sender=? THEN c.receiver ELSE c.sender END
   LEFT JOIN study_clock sc ON sc.owner=other.owner
   WHERE ? IN (c.sender,c.receiver) AND c.status IN ('pending','accepted')
   ORDER BY c.updated DESC`).bind(owner,owner,owner).all()
  return reply({code:self.code,contacts:results})
 }
 if(p?.op==='join'){
  await change('INSERT INTO chat_people(owner,code) VALUES(?,upper(hex(randomblob(8)))) ON CONFLICT(owner) DO NOTHING',owner)
  return reply({ok:true})
 }
 if(p?.op==='inviteRank'&&requestId(p.ref)){
  const n=await change(`INSERT INTO chat_pairs(id,sender,receiver,status,created,updated)
   SELECT ?,me.owner,other.owner,'pending',?,? FROM study_clock me CROSS JOIN study_clock other
   WHERE me.owner=? AND me.alias IS NOT NULL AND me.invite_ref IS NOT NULL
    AND other.invite_ref=? AND other.alias IS NOT NULL AND other.owner<>me.owner
    AND (SELECT count(*) FROM chat_pairs WHERE sender=me.owner AND created>?)<15
   ON CONFLICT DO NOTHING`,crypto.randomUUID(),now,now,owner,p.ref,now-3600000)
  if(!n)return reply({message:'Request unavailable. Refresh Rankings or check Chat for existing requests.'},409)
  return reply({ok:true})
 }
 if(p?.op==='invite'&&typeof p.code==='string'&&/^[A-F0-9]{16}$/.test(p.code)){
  const n=await change(`INSERT INTO chat_pairs(id,sender,receiver,status,created,updated)
  SELECT ?,?,other.owner,'pending',?,? FROM chat_people other
  WHERE other.code=? AND other.owner<>? AND EXISTS(SELECT 1 FROM chat_people WHERE owner=?)
  AND (SELECT count(*) FROM chat_pairs WHERE sender=? AND created>?)<15
  ON CONFLICT DO NOTHING`,crypto.randomUUID(),owner,now,now,p.code,owner,owner,owner,now-3600000)
  if(!n)return reply({message:'Request unavailable. Check the code, your requests or try again later.'},409)
  return reply({ok:true})
 }
 if(!requestId(p?.id))return denied()
 if(p.op==='accept'||p.op==='decline'){
  const n=await change("UPDATE chat_pairs SET status=?,updated=? WHERE id=? AND receiver=? AND status='pending'",p.op==='accept'?'accepted':'declined',now,p.id,owner)
  return n?reply({ok:true}):denied()
 }
 if(p.op==='block'){
  const n=await change("UPDATE chat_pairs SET status='blocked',updated=? WHERE id=? AND ? IN (sender,receiver) AND status IN ('pending','accepted')",now,p.id,owner)
  return n?reply({ok:true}):denied()
 }
 if(p.op==='send'&&requestId(p.clientId)&&validText(p.body,1200)&&p.body.trim()){
  const n=await change(`INSERT INTO chat_messages(channel,author,body,created,client_id)
   SELECT id,?,?,?,? FROM chat_pairs WHERE id=? AND status='accepted' AND ? IN (sender,receiver)
   AND (SELECT count(*) FROM chat_messages WHERE author=? AND created>?)<30
   ON CONFLICT(channel,author,client_id) DO NOTHING`,owner,p.body.trim(),now,p.clientId,p.id,owner,owner,now-60000)
  if(!n)return denied()
  return reply({ok:true})
 }
 return reply({message:'Check the request or message.'},400)
}
