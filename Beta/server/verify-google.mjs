// Verify the Firebase ID token, not the provider's Google access token.
// See https://firebase.google.com/docs/auth/admin/verify-id-tokens
import {createRemoteJWKSet,jwtVerify} from 'jose'

const keys=createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),{timeoutDuration:7000})
export function googleAuth(projectId,resolveKey=keys){
 return {async verifyIdToken(token){
  const {payload,protectedHeader}=await jwtVerify(token,resolveKey,{
   algorithms:['RS256'],issuer:'https://securetoken.google.com/'+projectId,audience:projectId,
   requiredClaims:['iat','exp','auth_time','sub','firebase','email_verified']
  })
  const now=Math.floor(Date.now()/1000)
  if(!protectedHeader.kid||payload.aud!==projectId||typeof payload.sub!=='string'||!payload.sub||payload.sub.length>128||
     !Number.isSafeInteger(payload.iat)||payload.iat>now||!Number.isSafeInteger(payload.auth_time)||payload.auth_time>now||
     payload.firebase?.sign_in_provider!=='google.com'||payload.email_verified!==true||payload.firebase?.tenant){
   throw Error('Invalid Firebase identity')
  }
  return {uid:payload.sub,email_verified:true,firebase:{sign_in_provider:'google.com'}}
 }}
}
