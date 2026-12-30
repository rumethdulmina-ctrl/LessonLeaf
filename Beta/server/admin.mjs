// Optional multi-user mode only. The private Netlify beta never loads this SDK.
import {createApi} from './api.mjs'

export async function adminApi({projectId,credential,emails,youtubeKey,clientId}){
 if(credential.project_id!==projectId||credential.type!=='service_account'||!emails.size)throw Error('Invalid test credentials')
 const [{cert,initializeApp},{getAuth},{initializeFirestore}]=await Promise.all([
  import('firebase-admin/app'),import('firebase-admin/auth'),import('firebase-admin/firestore')
 ])
 const app=initializeApp({projectId,credential:cert(credential)},'lessonleaf-beta')
 return createApi({db:initializeFirestore(app,{preferRest:true}),auth:getAuth(app),emails,youtubeKey,clientId})
}
