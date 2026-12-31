import {restorePersonal} from './portable.mjs'
import {communityRules} from './rules.mjs'
import {privateRules} from './personal.mjs'
import {createHash} from 'node:crypto'
import {reply,discover,videoInfo} from './sources.mjs'
import {libraryAction,RequestError,check} from './library.mjs'
import {chat} from './chat.mjs'

export const keyFor=uid=>createHash('sha256').update('LessonLeaf/beta/'+uid).digest('hex')
const actions=new Set(['transfer','recordings','preferences','requests','profile','plan','video','discover','chat','study','session','personal-folder'])
export function createApi({db:adminDb,auth,emails,personalStore,projectId,youtubeKey='',clientId=''}){
 return async function api(req){
  try{
   const url=new URL(req.url)
   check(url.pathname.startsWith('/api/')&&actions.has(url.pathname.slice(5)),404)
   check(['GET','POST'].includes(req.method),405)
   const token=/^Bearer (\S+)$/i.exec(req.headers.get('authorization')||'')?.[1]
   check(token,401,'Sign in to the test library.')
   const who=await auth.verifyIdToken(token).catch(()=>null)
   check(who?.uid&&who.email_verified===true&&who.firebase?.sign_in_provider==='google.com',401,'Use a verified Google account.')
   if(!personalStore)check(emails.has(who.email?.toLowerCase()),403,'This Google account is not on the beta tester list.')
   const key=keyFor(who.uid)
   const db=personalStore?personalStore(token,key):adminDb
   if(url.pathname==='/api/session'){
    if(db.personal){
     const connected=await db.ready(true)
     if(!connected||url.searchParams.get('setup')==='1'){
      return reply({scope:key,personal:!db.community,community:db.community,connected,
       setup:true,issue:connected?null:db.issue,projectId,rules:privateRules(who.uid,key),communityRules})
     }
    }
    return reply({scope:key,clientId,personal:!!db.personal&&!db.community,community:!!db.community})
   }
   if(req.headers.get('x-lessonleaf-library')!==key)return reply({code:'ACCOUNT_CHANGED',message:'Please reopen your test library.'},409)
   let input
   if(req.method==='POST'){
    check(req.headers.get('x-lessonleaf')==='1'&&req.headers.get('content-type')?.startsWith('application/json'),403)
    const raw=await req.text()
    check(Buffer.byteLength(raw)<=(url.pathname==='/api/transfer'?4000000:100000),413)
    try{input=JSON.parse(raw)}catch{throw new RequestError(400,'Invalid request.')}
    check(input&&typeof input==='object'&&!Array.isArray(input))
   }
   if(db.personal){
    check(url.pathname!=='/api/personal-folder',404)
    const social=url.pathname==='/api/study'||url.pathname==='/api/chat'
    if(social||(input&&!['/api/video','/api/discover'].includes(url.pathname))){
     check(await db.ready(social),403,'Check the Firestore rules and reload.')
    }
    if(url.pathname==='/api/chat')check(db.community,404)
    if(url.pathname==='/api/study'&&input?.op==='visibility')check(db.community,403)
   }
   if(url.pathname==='/api/transfer'){
    check(req.method==='POST'&&!!input,405)
    check(!!db.personal,403)
    return reply(await restorePersonal(db,key,input))
   }
   const env={YOUTUBE_API_KEY:youtubeKey}
   if(url.pathname==='/api/chat')return reply(await chat(db,key,url,input))
   if(url.pathname==='/api/video')return videoInfo(env,input)
   if(url.pathname==='/api/discover'){
    const sources=(await db.collection('betaState').doc(key).get()).data()?.plan?.sources||[]
    return await discover(sources,input,env)
   }
   if(url.pathname==='/api/personal-folder'){
    // Optional beta-only snapshot. No production credentials, chats or imports.
    const folder=await db.collection('betaFolders').doc(key).get()
    check(req.method==='GET'&&folder.exists,404)
    return reply(JSON.parse(folder.get('snapshot')))
   }
   const features={videoSearch:!!youtubeKey}
   if(!db.personal&&!input&&url.pathname==='/api/recordings'){
    const doc=await db.collection('betaFolders').doc(key).get()
    features.personalFolder=doc.exists
   }
   return reply(await libraryAction(db,key,url,input,features))
  }catch(err){
   if(err instanceof RequestError)return reply({message:err.message},err.status)
   return reply({message:'Could not sync the test library. Try again shortly.'},503)
  }
 }
}
