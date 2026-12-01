const { chromium } = require('playwright');global.ai=null;global.pl=null;global.cs=null;const fs=require('fs');
const cfg=JSON.parse(fs.readFileSync(require('path').join(__dirname,'../backend/plans.config.json')));cfg.examPassOpen=true;
(async()=>{
 const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:412,height:900}});
 const errs=[],api=[]; let planRec=null;
 await ctx.route(/vendor\/firebase\/firebase-auth-compat/,r=>r.fulfill({body:'',contentType:'text/javascript'}));
 await ctx.route(/vendor\/firebase\/firebase-app-compat/,r=>r.fulfill({body:fs.readFileSync('fbmock.js','utf8'),contentType:'text/javascript'}));
 await ctx.route(/checkout\.razorpay\.com/,r=>r.fulfill({contentType:'text/javascript',body:`window.Razorpay=function(o){this.o=o;window.__rzpOpts=o};Razorpay.prototype.on=function(){};Razorpay.prototype.open=function(){const o=this.o;setTimeout(()=>o.handler({razorpay_order_id:o.order_id,razorpay_payment_id:'pay_T',razorpay_signature:'sig'}),50)};`}));
 global.prog=null;await ctx.route(/firebaseio\.com/,r=>{const u=r.request().url();const m=r.request().method();if(/\/progress\.json/.test(u)){if(m==='PUT'){global.prog=JSON.parse(r.request().postData());}return r.fulfill({contentType:'application/json',body:JSON.stringify(m==='PUT'?global.prog:global.prog)});}r.fulfill({contentType:'application/json',body:JSON.stringify(/\/plan\.json/.test(u)?planRec:null)})});
 await ctx.route(/api\.jeeforge\.example/,async r=>{const u=new URL(r.request().url());const body=r.request().postData();api.push(u.pathname+' '+(body||''));
   const H={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type,Authorization'};
   if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:H});
   if(u.pathname==='/plans')return r.fulfill({headers:H,contentType:'application/json',body:JSON.stringify(cfg)});
   if(u.pathname==='/create-order'){const j=JSON.parse(body);return r.fulfill({headers:H,contentType:'application/json',body:JSON.stringify({orderId:'order_T',amount:cfg.plans[j.planId].prices[j.term],listAmount:cfg.plans[j.planId].prices[j.term],credit:0,currency:'INR',keyId:'rzp_test'})});}
   if(u.pathname==='/usage/question'){global.qn=(global.qn||0)+1;return r.fulfill({status:global.qn>3?429:200,headers:H,contentType:'application/json',body:JSON.stringify(global.qn<=3?{allowed:true,remaining:Math.max(0,3-global.qn)}:{allowed:false,remaining:0,plan:'free',limit:'questionsPerDay'})});}
   if(u.pathname==='/usage/mock'){return r.fulfill({status:429,headers:H,contentType:'application/json',body:'{"allowed":false,"limit":"mocksPerMonth"}'});}
   if(u.pathname==='/ai/chat'){global.ai=JSON.parse(body);return r.fulfill({headers:H,contentType:'application/json',body:JSON.stringify({answer:'Chapter: Rotational Motion\nTorque = r x F.'})});}
   if(u.pathname==='/trial'){planRec={plan:'pro',term:'trial',planActivatedAt:Date.now(),planExpiresAt:Date.now()+2*864e5,amountPaid:0};return r.fulfill({headers:H,contentType:'application/json',body:JSON.stringify({plan:planRec})});}
   if(u.pathname==='/parent-link'){global.pl=JSON.parse(body);return r.fulfill({headers:H,contentType:'application/json',body:JSON.stringify({url:'https://rzp.io/i/abc',amount:69900})});}
   if(u.pathname==='/consent/status'){return r.fulfill({headers:H,contentType:'application/json',body:JSON.stringify(global.cs||{dobSet:false,minor:false,consent:'none',allowed:false})});}
   if(u.pathname==='/profile/dob'){global.cs={dobSet:true,minor:true,consent:'none',allowed:false};return r.fulfill({headers:H,contentType:'application/json',body:'{"minor":true}'});}
   if(u.pathname==='/consent/request'){return r.fulfill({headers:H,contentType:'application/json',body:'{"link":"https://x/consent.html#t=abc"}'});}
   if(u.pathname==='/verify-payment'){planRec={plan:'basic',term:'monthly',planActivatedAt:Date.now(),planExpiresAt:Date.now()+30*864e5,amountPaid:7900};return r.fulfill({headers:H,contentType:'application/json',body:'{"success":true}'});}
   r.fulfill({status:404,headers:H,body:'{}'});});
 await ctx.route(/^https:\/\/jeeforge\.test\//,r=>{const u=new URL(r.request().url());let f=u.pathname==='/'?'/index.html':u.pathname;const fp=require('path').join(__dirname,'..')+f;
   if(!fs.existsSync(fp))return r.fulfill({status:404,body:''});r.fulfill({body:fs.readFileSync(fp),contentType:f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.png')?'image/png':f.endsWith('.woff2')?'font/woff2':'application/json'});});
 await ctx.route(/googleapis\.com|securetoken|identitytoolkit|firebaseapp\.com|gstatic\.com/,r=>{errs.push('BLOCKED real call '+r.request().url().slice(0,60));r.abort();});
 await ctx.route(/jeeforge\.test\/vendor\/firebase\//,r=>{const u=r.request().url();r.fulfill({contentType:'text/javascript',body:/app-compat/.test(u)?fs.readFileSync('fbmock.js','utf8'):''});});
 await ctx.route(/firebaseio\.com/,r=>{const u=r.request().url();const m=r.request().method();if(/\/progress\.json/.test(u)){if(m==='PUT'){global.prog=JSON.parse(r.request().postData());}return r.fulfill({contentType:'application/json',body:JSON.stringify(global.prog)});}r.fulfill({contentType:'application/json',body:JSON.stringify(/\/plan\.json/.test(u)?planRec:null)})});
 const p=await ctx.newPage(); p.on('pageerror',e=>errs.push('PAGEERR '+e.message)); p.on('dialog',d=>{errs.push('DIALOG '+d.message().slice(0,80)); d.dismiss();}); p.on('console',m=>{if(m.type()==='error'||/MOCK/.test(m.text()))errs.push(m.text().slice(0,200))});p.on('response',r=>{if(r.status()>=400)errs.push('HTTP '+r.status()+' '+r.url().slice(0,90))});p.on('framenavigated',f=>{if(f===p.mainFrame())errs.push('NAV '+f.url())});
 await p.goto('https://jeeforge.test/'); await p.waitForTimeout(2600);
 await p.click('#auth-more-btn'); await p.click('#tab-signup'); await p.fill('#su-name','Test');await p.fill('#su-username','tester1');await p.fill('#su-password','goodpass123');await p.fill('#su-confirm','goodpass123');
 await p.click('#signup-form .auth-btn'); await p.waitForTimeout(1500);
 await p.evaluate(()=>{profile.exam='JEE_MAIN';profile.level='dropper';profile.name='Test';finishOnboarding();}); await p.waitForTimeout(800);
 console.log('cur:',await p.evaluate(()=>firebase.auth().currentUser&&firebase.auth().currentUser.uid), 'win._jfUser:', await p.evaluate(()=>String(window._jfUser)));
 console.log('jfUser:',await p.evaluate(()=>typeof _jfUser!=='undefined'&&_jfUser?_jfUser.uid:String(_jfUser)),' fbReady:',await p.evaluate(()=>_jfFbReady));
 console.log('free limit:',await p.evaluate(()=>FREE_DAILY_LIMIT),' plan:',await p.evaluate(()=>getUserPlan()),' canPractice:',await p.evaluate(()=>canPractice()),' atLeastBasic:',await p.evaluate(()=>isPlanAtLeast('basic')));

 // Phase 2 checks
 await p.evaluate(()=>{const m=document.getElementById('diff-modal'); if(m) m.style.display='none'; startPractice('medium');}); await p.waitForTimeout(800);
 for(let i=0;i<4;i++){ await p.evaluate(()=>{qIdx=(qIdx+1)%quizPool.length;quizQ=quizPool[qIdx];renderQuiz();}); await p.waitForTimeout(400); }
 console.log('usage calls:', api.filter(a=>a.startsWith('/usage/question')).length, ' limit wall shown:', await p.evaluate(()=>!!document.getElementById('limit-wall')), ' canPractice:', await p.evaluate(()=>canPractice()));
 await p.evaluate(()=>{const w=document.getElementById('limit-wall'); if(w) w.remove();});
 await p.evaluate(()=>{window.__t=[];const o=showToast;window.showToast=function(m){window.__t.push(m);return o.apply(this,arguments)}; startMockTest('JM_FULL#1');}); await p.waitForTimeout(600);
 console.log('mock toast:', await p.evaluate(()=>window.__t));
 await p.evaluate(()=>{const o=document.getElementById('upgrade-sheet-overlay'); if(o) o.style.display='none'; openDoubtSolver('What is torque?');}); await p.waitForTimeout(300);
 console.log('doubt screen active:', await p.evaluate(()=>document.getElementById('doubt-screen').classList.contains('active')));
 await p.evaluate(()=>sendDoubt()); await p.waitForTimeout(800);
 console.log('ai roles sent:', JSON.stringify((global.ai||{}).messages||[]).slice(0,120));
 console.log('ai bubble:', await p.evaluate(()=>{const b=[...document.querySelectorAll('.doubt-bubble.ai')].pop();return b&&b.innerText.slice(0,60)}));

 // Phase 7 checks
 await p.waitForTimeout(1800);
 // v7.8: no automatic date-of-birth popup after sign-in; it opens when needed (AI doubt, payment, Profile → Cloud backup)
 const autoDob=await p.evaluate(()=>!!document.getElementById('jf-dob-sheet'));
 console.log('P7 dob sheet auto-opened (expect false):', autoDob); if(autoDob){console.log('FAIL dob sheet opened by itself');process.exitCode=1;}
 await p.evaluate(()=>jfShowDobSheet()); await p.waitForTimeout(200);
 console.log('P7 dob sheet:', await p.evaluate(()=>!!document.getElementById('jf-dob-sheet')));
 await p.fill('#jf-dob','2010-05-05'); await p.evaluate(()=>jfSubmitDob()); await p.waitForTimeout(2200);
 console.log('P7 consent sheet:', await p.evaluate(()=>!!document.getElementById('jf-consent-sheet')), ' allowed:', await p.evaluate(()=>_jfConsent.allowed));
 await p.evaluate(()=>{window.open=(u)=>{window.__wa2=u};navigator.share=undefined;}); await p.fill('#jf-parent-contact','mom@example.com'); await p.evaluate(()=>jfSendConsentLink()); await p.waitForTimeout(400);
 console.log('P7 wa:', (await p.evaluate(()=>window.__wa2||'')).slice(0,60));
 global.prog=null; await p.evaluate(()=>{LS.set('jf_stats',{correct:1,total:1,streak:1}); return jfPushProgress(false);}); await p.waitForTimeout(300);
 console.log('P7 minor push blocked:', global.prog===null);
 await p.evaluate(()=>{_jfConsent.allowed=true;});
 // Phase 6 checks
 console.log('P6:', JSON.stringify(await p.evaluate(()=>({hdr:document.getElementById('hdr-name').textContent, headerSignOut: !!document.querySelector('.app-header [onclick="doSignOut()"]'), nudge: !!document.querySelector('.upgrade-nudge'), pandaToggle: !!document.getElementById('pref-panda')}))));
 if (await p.evaluate(()=>typeof jfTogglePanda==='function')) { await p.evaluate(()=>jfTogglePanda(false)); console.log('P6 panda hidden:', await p.evaluate(()=>getComputedStyle(document.getElementById('panda-card')).display)); } else console.log('P6 panda: feature removed (skip)');
 // Phase 5 sync check
 await p.evaluate(()=>{LS.set('jf_stats',{correct:7,total:9,streak:2}); return jfPushProgress(false);}); await p.waitForTimeout(300);
 console.log('P5 pushed keys:', global.prog && Object.keys(global.prog.data).join(','), ' stats:', global.prog && global.prog.data.jf_stats);
 console.log('P5 merge:', JSON.stringify(await p.evaluate(()=>_jfMergeVal({a:3,l:[1,2],o:{x:1},s:'loc'},{a:5,l:[2,9],o:{y:2},s:'cloud'}))));
 // Phase 4 checks
 console.log('P4:', JSON.stringify(await p.evaluate(()=>{const c=[0,0,0,0];let skip=0;Q.forEach(q=>{if(!Array.isArray(q.o))return;const s=shuffleQuestion(q);if(!s._shuf)skip++;c[s.a]++;});
   const ok=Q.every(q=>{if(!Array.isArray(q.o))return true;const s=shuffleQuestion(q);return s.o[s.a]===q.o[q.a]});
   const pool=buildPool('medium');return {dist:c.map(n=>(100*n/Q.length).toFixed(0)+'%'),unshuffled:skip,answerTextPreserved:ok,poolSubjects:[...new Set(pool.map(q=>q.s))],droppedInPool:pool.filter(q=>JF_JEE_MAIN_DROPPED.test(q.ch)).length};})));
 // Phase 3 checks (free user)
 const gate=async(fn)=>p.evaluate(f=>{const o=document.getElementById('upgrade-sheet-overlay');o.style.display='none';try{jfRunAction(f)}catch(e){return 'ERR '+e.message}return o.style.display;},fn);
 console.log('booster→sheet:',await gate("openBoosterSetup()"),' spaced→sheet:',await gate("startSpacedReview()"),' advPYQ→sheet:',await gate("_selectPYQExam('JEE Advanced')"));
 await p.evaluate(()=>{switchTab('progress')}); await p.waitForTimeout(400);
 console.log('rank estimator locked:',await p.evaluate(()=>(document.getElementById('rank-estimator-section')||{}).innerText||'').then(t=>t.slice(0,60).replace(/\s+/g,' ')));
 await p.evaluate(()=>{switchTab('notes')}); await p.waitForTimeout(400);
 await p.evaluate(()=>renderNotes()); await p.waitForTimeout(200); console.log('notes lock:',await p.evaluate(()=>!!document.querySelector('.jf-notes-lock')), await p.evaluate(()=>[!!document.getElementById('notes-content'), getUserPlan(), can('formula_all')]));
 await p.evaluate(()=>{window.open=(u)=>{window.__wa=u}; navigator.share=undefined; showUpgradeSheet();}); await p.waitForTimeout(400);
 console.log('trial btn:',await p.evaluate(()=>/Start 7-day Pro trial/.test(document.getElementById('upgrade-plan-cards').innerText)));
 await p.screenshot({path:'p3sheet.png'});
 await p.evaluate(()=>{jfAskParent('pro','exam_pass');}); await p.waitForTimeout(600); console.log('details form before parent link:', await p.evaluate(()=>!!document.querySelector('[id*=details]'))); await p.evaluate(()=>document.querySelectorAll('[id*=details-sheet],[id*=jf-details]').forEach(o=>o.remove())); await p.waitForTimeout(400);
 console.log('parent wa:',(await p.evaluate(()=>window.__wa||'')).slice(0,90), ' body:', JSON.stringify(global.pl||null));
 await p.evaluate(()=>jfStartTrial()); await p.waitForTimeout(800);
 console.log('after trial plan:',await p.evaluate(()=>getUserPlan()),' booster allowed:',await p.evaluate(()=>can('exam_booster')),' rank allowed:',await p.evaluate(()=>can('percentile_estimate')));
 await p.evaluate(()=>showUpgradeSheet('exam_booster')); await p.waitForTimeout(500);
 console.log('banner:',await p.textContent('#upgrade-feature-banner'));
 const txt=await p.evaluate(()=>document.getElementById('upgrade-plan-cards').innerText.replace(/\s+/g,' '));
 console.log('sheet:',txt.slice(0,700));
 await p.screenshot({path:'p1sheet.png'});
 console.log('first btn:', await p.locator('#upgrade-plan-cards button').first().getAttribute('data-onclick'), ' Razorpay:', await p.evaluate(()=>typeof Razorpay));
 await p.evaluate(()=>{window.__toasts=[];const o=showToast;window.showToast=function(m,t){window.__toasts.push(m);return o.apply(this,arguments)}});
 await p.locator('#upgrade-plan-cards button').first().click(); await p.waitForTimeout(1500);
 console.log('toasts:', await p.evaluate(()=>window.__toasts));
 console.log('rzp opts amount:',await p.evaluate(()=>window.__rzpOpts&&window.__rzpOpts.amount),' desc:',await p.evaluate(()=>window.__rzpOpts&&window.__rzpOpts.description));
 console.log('after pay plan:',await p.evaluate(()=>getUserPlan()),' badge:',await p.textContent('#plan-tier-badge'));
 console.log('api:',api.join(' | '));
 console.log('ERR:',errs.join('\n'));
 await b.close();
})();
