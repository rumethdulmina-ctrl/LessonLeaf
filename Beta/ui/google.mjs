import {initializeApp} from 'firebase/app'
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from 'firebase/auth'
export async function connect(start,error){
 const web=typeof __LEAF_WEB_CONFIG__==='undefined'?null:__LEAF_WEB_CONFIG__
 const config=web?null:await fetch('/api/config',{cache:'no-store'})
 if(!web&&!config.ok){
  document.getElementById('intro').textContent='You can explore the sample library while we set up Google sign-in. Sample changes reset when you reload.'
  throw Error('Sign-in settings unavailable (HTTP '+config.status+'). Please retry.')
 }
 const forget=()=>{try{localStorage.removeItem('lessonleaf.active.v1');indexedDB.deleteDatabase('LessonLeaf-Device')}catch{}}
 const auth=getAuth(initializeApp(web||await config.json()))
 const provider=new GoogleAuthProvider()
 provider.setCustomParameters({prompt:'select_account'})
 await auth.authStateReady()
 const button=document.getElementById('google')
 let opened=false,leaving=false
 async function enter(user){
  try{
   await start(async force=>{
    if(auth.currentUser?.uid!==user.uid)throw Error('Please sign in again.')
    return user.getIdToken(force)
   },async()=>{leaving=true;forget();try{await signOut(auth)}catch(e){leaving=false;throw e}},user.email)
   opened=true
   onAuthStateChanged(auth,current=>{if(!leaving&&current?.uid!==user.uid){forget();location.reload()}})
  }catch(e){
   if(e.code==='auth/user-disabled'||e.code==='auth/user-token-expired'){forget();await signOut(auth).catch(()=>{})}
   error(e.message)
  }finally{if(!opened)button.disabled=false}
 }
 button.onclick=async()=>{
  button.disabled=true
  error('')
  try{const result=await signInWithPopup(auth,provider);await enter(result.user)}
  catch(e){
   error(e.code==='auth/popup-blocked'?'Allow pop-ups or open this beta in Safari or Chrome.':
    e.code==='auth/unauthorized-domain'?'In Firebase Authentication settings, add '+location.hostname+' to Authorized domains.':
    ['auth/configuration-not-found','auth/operation-not-allowed','auth/admin-restricted-operation'].includes(e.code)?'Enable Google in Firebase Authentication, select a support email and save.':
    e.code==='auth/popup-closed-by-user'?'Sign-in cancelled.':'Google sign-in was unavailable. Try again in your browser.')
   button.disabled=false
  }
 }
 if(auth.currentUser)await enter(auth.currentUser)
 else {forget();button.disabled=false}
}
