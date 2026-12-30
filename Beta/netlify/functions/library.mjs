import {personalStore} from '../../server/personal.mjs'
import {createApi} from '../../server/api.mjs'
import {reply} from '../../server/sources.mjs'
import {googleAuth} from '../../server/verify-google.mjs'

const env=key=>globalThis.Netlify?.env?.get(key)??process.env[key]
let api
export const config={path:'/api/*'}
export default async function library(req){
 try{
  const projectId=env('BETA_FIREBASE_PROJECT')
  const apiKey=env('BETA_FIREBASE_API_KEY')
  const appId=env('BETA_FIREBASE_APP_ID')
  const admin=env('BETA_FIREBASE_ADMIN_JSON')
  const testerList=env('BETA_EMAILS')
  const personal=env('BETA_PERSONAL_AUTH')==='1'&&!admin&&!testerList
  const emails=new Set((testerList||'').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean))
  const missing=()=>reply({message:'The private beta needs its Firebase settings. Please check the Netlify deployment.'},503)
  if(!projectId||!apiKey||!appId||(!personal&&(!emails.size||!admin))||
   !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)||projectId.startsWith('demo-')||
   env('FIRESTORE_EMULATOR_HOST')||env('FIREBASE_AUTH_EMULATOR_HOST'))return missing()
  if(new URL(req.url).pathname==='/api/config')return reply({projectId,apiKey,appId,authDomain:projectId+'.firebaseapp.com'})
  if(personal){
   return await createApi({projectId,auth:googleAuth(projectId),personalStore:personalStore(projectId)})(req)
  }
  if(!api){
   const {adminApi}=await import('../../server/admin.mjs')
   api=await adminApi({projectId,credential:JSON.parse(admin),emails,
    youtubeKey:env('BETA_YOUTUBE_API_KEY')||'',clientId:env('BETA_YOUTUBE_CLIENT_ID')||''})
  }
  return await api(req)
 }catch{return reply({message:'Test project unavailable. Check the beta configuration.'},503)}
}
