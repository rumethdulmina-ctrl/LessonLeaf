import test from 'node:test'
import assert from 'node:assert/strict'
import {generateKeyPair,SignJWT,createLocalJWKSet,exportJWK} from 'jose'
import {googleAuth} from '../server/verify-google.mjs'
import handler from '../netlify/functions/library.mjs'

test('Private beta requires a valid Firebase ID token for the right project and provider',async()=>{
 const {publicKey,privateKey}=await generateKeyPair('RS256')
 const key=await exportJWK(publicKey)
 const project='test-only-leaf'
 const auth=googleAuth(project,createLocalJWKSet({keys:[{...key,kid:'test',alg:'RS256'}]}))
 const now=Math.floor(Date.now()/1000)
 const sign=fields=>new SignJWT({email_verified:true,sub:'TestUser',firebase:{sign_in_provider:'google.com'},
  auth_time:now-45,iat:now-45,iss:'https://securetoken.google.com/'+project,aud:project,exp:now+3600,...fields})
  .setProtectedHeader({alg:'RS256',kid:'test'}).sign(privateKey)
 assert.equal((await auth.verifyIdToken(await sign({}))).uid,'TestUser')
 for(const fields of [{aud:'another-project'},{iss:'https://example.test'},{exp:now-20},{auth_time:now+1000},
  {email_verified:false},{firebase:{sign_in_provider:'password'}},{sub:''}]){
  await assert.rejects(auth.verifyIdToken(await sign(fields)))
 }
})
test('Web config, session and emulator restrictions are independent',async()=>{
 const config={BETA_FIREBASE_PROJECT:'test-only-leaf',BETA_FIREBASE_API_KEY:'DEMO_KEY',BETA_FIREBASE_APP_ID:'1:1:web:123',BETA_PERSONAL_AUTH:'1'}
 const original=globalThis.Netlify
 globalThis.Netlify={env:{get:k=>config[k]??''}}
 const call=path=>handler(new Request('https://example.test/api/'+path))
 try{
  assert.deepEqual(await (await call('config')).json(),{projectId:'test-only-leaf',apiKey:'DEMO_KEY',appId:'1:1:web:123',authDomain:'test-only-leaf.firebaseapp.com'})
  assert.equal((await call('session')).status,401)
  config.BETA_EMAILS='test@example.test'
  assert.equal((await call('config')).status,503)
  delete config.BETA_EMAILS
  config.FIRESTORE_EMULATOR_HOST='127.0.0.1:8798'
  assert.equal((await call('config')).status,503)
 }finally{globalThis.Netlify=original}
})
