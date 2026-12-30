import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readdirSync,readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {randomUUID} from 'node:crypto'
import worker from '../dist/server/index.js'

const db=new DatabaseSync(':memory:')
for(const path of readdirSync('drizzle').sort())db.exec(readFileSync('drizzle/'+path,'utf8'))
const DB={prepare(sql){return {bind(...v){return {all:async()=>({results:db.prepare(sql).all(...v)})}}}},batch(stmts){return Promise.all(stmts.map(x=>x.all()))}}
const url='https://example.test/transfer'
const run=(id,method='GET',headers={})=>worker.fetch(new Request(url,{method,headers:{...(id?{'oai-authenticated-user-id':id}:{}),...headers}}),{DB})
for(const user of ['test-a','test-b']){
 const rid=randomUUID()
 db.prepare('INSERT INTO recordings VALUES (?,?,?,?,?)').run(user,rid,3,JSON.stringify({note:'note-'+user}),1000)
 db.prepare('INSERT INTO video_days VALUES (?,?,?,?)').run(user,rid,20004,5840)
 db.prepare('INSERT INTO study_days VALUES (?,?,?)').run(user,20004,360)
 db.prepare('INSERT INTO course_profile VALUES (?,?,?,?)').run(user,1,'Physical Science','[0,1,2,3]')
 db.prepare('INSERT INTO study_plan VALUES (?,?,?,?)').run(user,1,'[]',25)
 db.prepare('INSERT INTO dashboard_settings VALUES (?,?,?,?)').run(user,1,'{}',null)
 db.prepare('INSERT INTO improvements(id,owner,detail,created,review_key) VALUES(?,?,?,?,?)').run(randomUUID(),user,'study tip',45,'sensitive-review-key')
 db.prepare('INSERT INTO chat_people VALUES(?,?)').run(user,'private-contact-'+user)
}
assert.match(await (await run('')).text(),/Continue with ChatGPT/)
assert.equal((await run('','POST')).status,401)
const page=await (await run('test-a')).text()
new Script(page.split('<script>')[1].split('</script>')[0])
const scope=page.match(/'X-LessonLeaf-Library':'([a-f0-9]+)'/)[1]
const h={'X-LessonLeaf':'1','X-LessonLeaf-Library':scope,Origin:'https://example.test'}
assert.equal((await run('test-b','POST',h)).status,403)
assert.equal((await run('test-a','POST',{...h,Origin:'https://wrong.test'})).status,403)
assert.equal((await run('test-a','POST')).status,403)
assert.equal((await run('test-a','DELETE',h)).status,405)
for(const useBatch of [true,false]){
 if(!useBatch)delete DB.batch
 const response=await run('test-a','POST',h)
 assert.equal(response.status,200)
 assert.match(response.headers.get('cache-control'),/no-store/)
 assert.match(response.headers.get('content-disposition'),/^attachment/)
 const text=await response.text(),{format,data}=JSON.parse(text)
 assert.equal(format,'lessonleaf-personal-1')
 assert.equal(Object.keys(data).length,7)
 for(const rows of Object.values(data))assert.equal(rows.length,1)
 assert.match(text,/note-test-a/)
 assert.doesNotMatch(text,/test-b|review.key|private-contact|owner|chat_|token|probe/i)
}
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM recordings').get().n,2)
db.close()
console.log('PASS personal download, login, account changes, origin checks, seven tables and field exclusions')
