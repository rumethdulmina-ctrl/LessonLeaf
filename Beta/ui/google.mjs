import {initializeApp} from 'firebase/app'
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from 'firebase/auth'

// Reuse the same supported Firebase SDK for the original library entry.
export {initializeApp,getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged}

function signInError(e){
 switch(e.code){
 case 'auth/popup-blocked':return 'Allow pop-ups for LessonLeaf, or open this page in Safari or Chrome.'
 case 'auth/unauthorized-domain':return 'The project owner needs to add '+location.hostname+' to Firebase Authentication’s authorized domains.'
 case 'auth/operation-not-allowed':case 'auth/configuration-not-found':case 'auth/admin-restricted-operation':
  return 'The project owner needs to enable Google sign-in in Firebase Authentication.'
 case 'auth/web-storage-unsupported':case 'auth/operation-not-supported-in-this-environment':
  return 'Open this page in Safari or Chrome with site storage enabled.'
 case 'auth/network-request-failed':return 'Google couldn’t connect. Check your signal and retry.'
 case 'auth/popup-closed-by-user':case 'auth/cancelled-popup-request':return 'Sign-in closed. Choose your account to try again.'
 case 'auth/too-many-requests':return 'Too many attempts. Please wait a few minutes before trying again.'
 case 'auth/user-disabled':return 'This account is disabled. Choose a different account.'
 case 'auth/user-token-expired':case 'auth/invalid-user-token':return 'Your Google sign-in expired. Choose your account again.'
 default:return 'Google sign-in was unavailable. Please retry in your browser.'
 }
}
export async function connect(start,show){
 const config=await fetch('/api/config',{cache:'no-store',redirect:'error',credentials:'omit'})
 if(!config.ok)throw Error('Sign-in settings unavailable (HTTP '+config.status+'). Please retry.')
 const forget=()=>{try{localStorage.removeItem('lessonleaf.active.v1');indexedDB.deleteDatabase('LessonLeaf-Device');sessionStorage.removeItem('leaf.timer.v1');sessionStorage.removeItem('leafView')}catch{}}
 const web=await config.json()
 if(location.hostname==='lessonleaf-google-beta.netlify.app'&&(
  web.projectId!=='lessonleaf-beta'||web.authDomain!=='lessonleaf-beta.firebaseapp.com'||
  !/^AIza[0-9a-zA-Z_-]{35}$/.test(web.apiKey)||!/^1:1080182173237:web:[0-9a-f]+$/.test(web.appId)
 ))throw Error('Sign-in settings do not match the LessonLeaf beta.')
 const auth=getAuth(initializeApp(web))
 const provider=new GoogleAuthProvider()
 provider.setCustomParameters({prompt:'select_account'})
 const button=document.getElementById('google'),retry=document.getElementById('retry')
 let leaving=false
 const busy=locked=>{button.disabled=locked;retry.disabled=locked}
 const logout=async()=>{
  leaving=true
  forget()
  try{await signOut(auth)}catch(e){leaving=false;throw e}
 }
 async function enter(user){
  busy(true)
  show('Opening your library…',true)
  const same=()=>auth.currentUser?.uid===user.uid
  try{
   await start(async force=>{
    if(!same())throw Error('Your account changed. Choose your account again.')
    const result=await user.getIdToken(force)
    if(!same())throw Error('Your account changed. Choose your account again.')
    return result
   },logout,user.email)
   retry.hidden=true
   onAuthStateChanged(auth,current=>{if(!leaving&&current?.uid!==user.uid){forget();location.reload()}})
  }catch(e){
   const invalid=['auth/user-disabled','auth/user-token-expired','auth/invalid-user-token'].includes(e.code)
   if(invalid&&same())await logout().catch(()=>{})
   show(e.code?signInError(e):e.message||'Could not open your library. Please retry.')
   retry.hidden=!same()||invalid
   busy(false)
  }
 }
 retry.onclick=()=>auth.currentUser?enter(auth.currentUser):location.reload()
 button.onclick=async()=>{
  busy(true)
  show('Choose a Google account…',true)
  const before=auth.currentUser?.uid
  try{
   const result=await signInWithPopup(auth,provider)
   if(before&&before!==result.user.uid)forget()
   await enter(result.user)
  }catch(e){show(signInError(e));busy(false)}
 }
 await auth.authStateReady()
 if(auth.currentUser)await enter(auth.currentUser)
 else{forget();busy(false)}
}
