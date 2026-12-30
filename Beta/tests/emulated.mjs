import {initializeApp} from 'firebase-admin/app'
import {getAuth} from 'firebase-admin/auth'
import {getFirestore} from 'firebase-admin/firestore'
import {createApi} from '../server/api.mjs'
if(process.env.FIRESTORE_EMULATOR_HOST!=='127.0.0.1:8798'||process.env.FIREBASE_AUTH_EMULATOR_HOST!=='127.0.0.1:9198')throw Error('Use the isolated emulators only.')
const app=initializeApp({projectId:'demo-lessonleaf'})
export const auth=getAuth(app),db=getFirestore(app)
export const email=name=>name+'@example.test'
export function createSandbox(names){return createApi({db,auth,emails:new Set(names.map(email))})}
export async function identity(name,verified=true,provider='google.com'){
 const claims={sub:'fake-'+name,email:email(name),email_verified:verified,name:'Test student'}
 const response=await fetch('http://127.0.0.1:9198/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo-key',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
  requestUri:'http://localhost',returnSecureToken:true,postBody:new URLSearchParams({providerId:provider,id_token:JSON.stringify(claims)}).toString()
 })})
 const data=await response.json()
 if(!data.idToken)throw Error('Firebase test login failed ('+response.status+').')
 return data.idToken
}
