(function(){
 const K='__mock_fb_user';let listeners=[];let cur=null;
 try{const u=JSON.parse(localStorage.getItem(K));if(u)cur=mk(u);}catch(e){}
 function mk(d){return {uid:d.uid,email:d.email,displayName:d.displayName,providerData:[{providerId:'password'}],
   metadata:{creationTime:'a',lastSignInTime:d.fresh?'a':'b'},
   async updateProfile(p){this.displayName=p.displayName;save(this);},async sendEmailVerification(){},async reload(){},
   async getIdToken(){return 'TOKEN_'+this.uid},async getIdTokenResult(){return {claims:{admin:this.email==='boss@x.com'}}}};}
 function save(u){localStorage.setItem(K,JSON.stringify({uid:u.uid,email:u.email,displayName:u.displayName}));}
 const users=JSON.parse(localStorage.getItem('__mock_users')||'{}');
 function emit(){listeners.forEach(f=>f(cur));}
 const auth={get currentUser(){return cur},setPersistence(){},
  getRedirectResult:async()=>{const r=sessionStorage.getItem('__mock_redirect');if(!r)return null;sessionStorage.removeItem('__mock_redirect');if(r==='fail')throw {code:'auth/network-request-failed'};cur=mk({uid:'uid_chrome_'+r,email:r+'@gmail.com',displayName:'Chrome User'});save(cur);return {user:cur}},
  async signInWithRedirect(){window.__mockRedirects=(window.__mockRedirects||0)+1;sessionStorage.setItem('__mock_redirect',window.__mockRedirectAs||'riya');setTimeout(()=>location.reload(),30)},
  async signInWithCustomToken(t){if(!/^custom_/.test(t))throw {code:'auth/invalid-custom-token'};cur=mk({uid:t.slice(7),email:t.slice(7)+'@gmail.com',displayName:'Google User',fresh:true});save(cur);setTimeout(emit,50);return {user:cur}},
  onAuthStateChanged(f){listeners.push(f);setTimeout(()=>f(cur),10);return()=>{}},
  async createUserWithEmailAndPassword(e,p){if(users[e])throw {code:'auth/email-already-in-use'};users[e]=p;localStorage.setItem('__mock_users',JSON.stringify(users));
    cur=mk({uid:'uid_'+e.replace(/\W/g,''),email:e,fresh:true});save(cur);setTimeout(emit,50);return {user:cur}},
  async signInWithEmailAndPassword(e,p){if(users[e]!==p)throw {code:'auth/invalid-credential'};cur=mk({uid:'uid_'+e.replace(/\W/g,''),email:e,displayName:e.split('@')[0]});save(cur);emit();return {user:cur}},
  async signInWithCredential(c){if(!c||!c.idToken)throw {code:'auth/invalid-credential'};const e='g_'+c.idToken.slice(0,8)+'@gmail.com';cur=mk({uid:'uid_google_'+c.idToken.replace(/\W/g,'').slice(0,12),email:e,displayName:'Google User',fresh:true});save(cur);setTimeout(emit,50);return {user:cur}},
  async signOut(){console.log("MOCK signOut "+new Error().stack.split("\n")[2]);cur=null;localStorage.removeItem(K);emit()},async sendPasswordResetEmail(){}};
 const authFn=()=>auth;authFn.Auth={Persistence:{LOCAL:'local',SESSION:'session'}};authFn.GoogleAuthProvider=function(){this.setCustomParameters=()=>{}};authFn.GoogleAuthProvider.credential=(idToken)=>({providerId:'google.com',idToken});
 window.firebase={initializeApp(){},auth:authFn};
})();
