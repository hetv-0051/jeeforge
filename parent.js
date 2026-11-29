/* v7.6: moved out of parent.html (CSP without unsafe-inline). */
var API=document.querySelector('meta[name="jf-api"]').content.replace(/\/$/,'');
var token=(location.hash.match(/t=([0-9a-f]{48})/)||[])[1];
var out=document.getElementById('out');
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function msg(t){out.innerHTML='<div class="card">'+esc(t)+'</div>'}
var EX={JEE_MAIN:'JEE Main',JEE_ADV:'JEE Advanced',NEET:'NEET UG'},SUB={physics:'Physics',chemistry:'Chemistry',mathematics:'Maths',biology:'Biology'};
var RS={silly:'Silly mistakes',concept:'Concept gaps',time:'Ran out of time',unknown:"Didn't know"};
if(!token)msg('This link is incomplete. Ask your child to send it again.');
else fetch(API+'/parent-report/view',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:token})})
.then(function(r){return r.json().then(function(j){return[r.ok,j]})}).then(function(x){
 if(!x[0])return msg(x[1].error||'Could not load the report.');var r=x[1],w=r.week;
 var max=Math.max.apply(null,r.daily.map(function(d){return d.questions}).concat([1]));
 var h='<div class="card"><h1>'+esc(r.studentFirstName)+"'s week</h1><div class=\"muted\">"+(r.targetExam?esc(EX[r.targetExam]||r.targetExam)+' '+esc(r.targetYear||'')+' · ':'')+'Updated '+new Date(r.generatedAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})+'</div></div>';
 h+='<div class="card"><h2>Last 7 days</h2><div class="grid"><div class="stat"><b>'+w.questions+'</b>questions</div><div class="stat"><b>'+(w.accuracy==null?'—':w.accuracy+'%')+'</b>correct</div><div class="stat"><b>'+w.activeDays+'/7</b>days studied</div><div class="stat"><b>'+w.minutes+'</b>minutes on questions</div></div>';
 h+='<div style="margin-top:14px" class="bars">'+r.daily.map(function(d){return'<div title="'+d.questions+'" style="height:'+Math.round(d.questions/max*100)+'%"></div>'}).join('')+'</div><div class="days">'+r.daily.map(function(d){return'<span>'+new Date(d.date+'T12:00:00+05:30').toLocaleDateString('en-IN',{weekday:'short'})+'</span>'}).join('')+'</div>';
 var subs=Object.keys(w.bySubject);if(subs.length)h+=subs.map(function(s){var b=w.bySubject[s];return'<div class="row"><span>'+esc(SUB[s]||s)+'</span><span>'+b.questions+' Qs · '+(b.accuracy==null?'—':b.accuracy+'%')+'</span></div>'}).join('');
 h+='</div><div class="card"><h2>Overall</h2><div class="row"><span>Questions answered</span><b>'+r.overall.questions+'</b></div><div class="row"><span>Overall accuracy</span><b>'+(r.overall.accuracy==null?'—':r.overall.accuracy+'%')+'</b></div><div class="row"><span>Current streak</span><b>'+r.streak.days+' days</b></div></div>';
 if(r.mocks.length)h+='<div class="card"><h2>Recent mock tests</h2>'+r.mocks.map(function(m){return'<div class="row"><span>'+esc(m.exam)+' · '+esc(m.date)+'</span><b>'+m.score+' / '+m.maxScore+'</b></div>'}).join('')+'</div>';
 if(r.weakChapters.length||r.strongChapters.length)h+='<div class="card"><h2>Chapters</h2>'+r.weakChapters.map(function(c){return'<div class="row"><span>Needs work: '+esc(c.chapter)+'</span><b style="color:var(--bad)">'+c.accuracy+'%</b></div>'}).join('')+r.strongChapters.map(function(c){return'<div class="row"><span>Strong: '+esc(c.chapter)+'</span><b style="color:var(--good)">'+c.accuracy+'%</b></div>'}).join('')+'</div>';
 var mr=r.mistakeReasons,tot=0;for(var k in mr)tot+=mr[k];if(tot)h+='<div class="card"><h2>Why marks are lost</h2>'+Object.keys(RS).map(function(k){return'<div class="row"><span>'+RS[k]+'</span><b>'+Math.round(mr[k]/tot*100)+'%</b></div>'}).join('')+'</div>';
 out.innerHTML=h+'<div id="wa"></div>';waCard();
}).catch(function(){msg('No connection. Please try again.')});
/* v8.1: the parent can choose to get this report on WhatsApp every Sunday (their own opt-in; STOP stops it). */
function post(p,b){return fetch(API+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(function(r){return r.json().then(function(j){return[r.ok,j]})})}
function waCard(){var box=document.getElementById('wa');if(!box)return;
 post('/parent-report/wa-status',{token:token}).then(function(x){if(!x[0]||!x[1].enabled){box.innerHTML='';return}
  if(x[1].optedIn){box.innerHTML='<div class="card"><h2>WhatsApp</h2><p>You get this report on WhatsApp every '+esc(x[1].sendsAt)+'. Reply STOP to the message to stop, or:</p><button id="wa-off" class="wbtn">Stop WhatsApp messages</button><p id="wa-m" class="muted"></p></div>';
   document.getElementById('wa-off').addEventListener('click',function(){post('/parent-report/wa-optout',{token:token}).then(function(){waCard()})});return}
  box.innerHTML='<div class="card"><h2>Get this on WhatsApp</h2><p>A short summary with this link, every '+esc(x[1].sendsAt)+'. Your number is kept encrypted and used only for this.</p>'+
   '<form id="wa-f"><input id="wa-p" type="tel" inputmode="numeric" maxlength="14" placeholder="Your 10-digit mobile number" autocomplete="tel" class="winp" required>'+
   '<label class="wck"><input id="wa-a" type="checkbox" required> I am the parent / guardian and I agree to receive one WhatsApp message a week from JEEForge. I can reply STOP any time.</label>'+
   '<button class="wbtn" type="submit">Send it to me every week</button><p id="wa-m" class="muted"></p></form></div>';
  document.getElementById('wa-f').addEventListener('submit',function(e){e.preventDefault();var m=document.getElementById('wa-m');m.textContent='Saving…';
   post('/parent-report/wa-optin',{token:token,phone:document.getElementById('wa-p').value,agree:document.getElementById('wa-a').checked}).then(function(y){if(y[0])waCard();else m.textContent=y[1].error||'Could not save.'}).catch(function(){m.textContent='No connection. Please try again.'})});
 }).catch(function(){box.innerHTML=''})}
