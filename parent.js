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
 out.innerHTML=h;
}).catch(function(){msg('No connection. Please try again.')});
