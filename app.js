const $=s=>document.querySelector(s), esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const THEME_KEY='itis3140-theme';
function setTheme(theme,save=false){const dark=theme==='dark';document.documentElement.dataset.theme=dark?'dark':'light';const button=$('#theme-toggle');if(button){button.setAttribute('aria-pressed',String(dark));button.setAttribute('aria-label',`Switch to ${dark?'light':'dark'} mode`);button.querySelector('.theme-glyph').textContent=dark?'☀':'☾';button.querySelector('.theme-label').textContent=dark?'Light mode':'Dark mode';}if(save)try{localStorage.setItem(THEME_KEY,dark?'dark':'light');}catch{}}
setTheme(document.documentElement.dataset.theme);
$('#theme-toggle').onclick=()=>setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark',true);
const KEY='itis3140-final-v1';let storageOK=true, saved={cards:{},plan:{},tests:[]};try{const s=JSON.parse(localStorage.getItem(KEY));if(s?.cards&&s?.plan&&Array.isArray(s.tests))saved=s;}catch{storageOK=false;}
let mode='flash',topic=-1,filter='all',deck=[],idx=0,flipped=false,learn=null,learnVariant=-1,fill=null,match=null,test=null,timer=null,testConfig={count:28,format:'mixed'},matchConfig={count:6},fillConfig={count:8},recent={learn:[],fill:[],match:[],test:[]};
const shuffled=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
function pickFresh(pool,count,previous=[],uniqueBy=x=>x.id){if(count<=0)return [];const old=new Set(previous),keys=new Set(),picked=[];for(const item of [...pool.filter(x=>!old.has(x.key??x.id)),...pool.filter(x=>old.has(x.key??x.id))]){const key=uniqueBy(item);if(keys.has(key))continue;keys.add(key);picked.push(item);if(picked.length===count)break;}return picked;}
const state=c=>saved.cards[c.id]||{seen:0,streak:0,misses:0,star:false,due:0};function source(c) {
  const reference = REFERENCES[c.topic];
  const locator = c.reference || (c.topic === 9 ? (c.page === 2 ? 'Midterm Q2' : 'Final Review slide ' + c.page)
    : c.topic === 10 ? 'Midterm review · Q' + c.page
    : [1,4].includes(c.topic) ? reference : reference + ' · slide ' + c.page);
  return `<span class="source-note muted small">${esc(locator)}</span>`;
}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(saved));storageOK=true;}catch{storageOK=false;}$('#save-state').textContent=storageOK?'Progress saved on this browser only.':'Storage unavailable. Back up progress before closing.';$('#save-state').classList.toggle('storage-warning',!storageOK);renderStats();}
function toast(s){$('#toast').textContent=s;$('#toast').style.display='block';clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>$('#toast').style.display='none',3200);}
function recall(c,ok){const s={...state(c)};s.seen++;s.streak=ok?s.streak+1:0;s.misses+=ok?0:1;s.due=Date.now()+(ok?(s.streak>=2?86400000:600000):600000);saved.cards[c.id]=s;persist();}
function available(){return CARDS.filter(c=>(topic<0||c.topic===topic)&&(filter==='all'||filter==='star'&&state(c).star||filter==='weak'&&state(c).streak<2||filter==='due'&&state(c).due<=Date.now()));}
function rebuild(){deck=available();idx=0;flipped=false;}
function renderStats(){const n=CARDS.filter(c=>state(c).seen>0).length,conf=CARDS.filter(c=>state(c).streak>=2).length,due=CARDS.filter(c=>state(c).seen&&state(c).due<=Date.now()).length;$('#stats').innerHTML=`<div class="stat progress-stat"><strong>${Math.round(conf/CARDS.length*100)}%</strong><span>Recall<br>confidence</span></div><div class="stat"><strong>${n}<span> / ${CARDS.length}</span></strong><span>Cards<br>reviewed</span></div><div class="stat"><strong>${conf}</strong><span>Two correct<br>recalls</span></div><div class="stat"><strong>${due}</strong><span>Due for<br>review</span></div>`;}
function renderNav(){ $('#topics').innerHTML=[[-1,'All topics'],...TOPICS.map((t,i)=>[i,t])].map(([i,t])=>`<button data-topic="${i}" class="${topic===i?'active':''}" aria-pressed="${topic===i}"><span class="topic-num">${i<0?'▦':String(i+1).padStart(2,'0')}</span><span>${t}</span><span class="topic-count">${i<0?CARDS.length:CARDS.filter(c=>c.topic===i).length}</span></button>`).join('');$('#tabs').innerHTML=[['flash','▤','Flashcards'],['learn','✦','Learn'],['fill','⌨','Fill in blank'],['match','⇄','Match'],['test','✓','Practice test'],['plan','◷','Exam guide']].map(([m,icon,t])=>`<button data-mode="${m}" class="${mode===m?'active':''}" aria-pressed="${mode===m}">${icon} &nbsp;${t}</button>`).join('');}
function render(){renderNav();renderStats();({flash:renderFlash,learn:renderLearn,fill:renderFill,match:renderMatch,test:renderTest,plan:renderPlan}[mode])();}
function switchMode(m){if(!['flash','learn','fill','match','test','plan'].includes(m))return;mode=m;render();}
function renderFlash(){
 const c=deck[idx];
 $('#workspace').innerHTML=`<div class="toolbar"><div class="toolbar-group"><strong>${topic<0?'All topics':esc(TOPICS[topic])}</strong><span class="badge">${deck.length} cards</span></div><div class="toolbar-group"><select id="filter" aria-label="Filter cards"><option value="all">All cards</option><option value="weak">Needs practice</option><option value="due">Due + new</option><option value="star">Starred</option></select><button id="shuffle">⇄ Shuffle</button></div></div>${c?`<div class="card-wrap"><button class="star ${state(c).star?'on':''}" id="star" aria-label="${state(c).star?'Unstar':'Star'} card" aria-pressed="${!!state(c).star}">${state(c).star?'★':'☆'}</button><button id="flip" class="flashcard ${flipped?'answer':''}" aria-label="${flipped?'Show question':'Flip card to reveal answer'}"><div class="card-top"><span class="badge">${esc(TOPICS[c.topic])}</span><span class="section-label">${flipped?'ANSWER':'QUESTION'}</span></div><div class="card-main"><h2>${esc(flipped?c.a:c.q)}</h2>${flipped?`<p>${esc(c.why)}</p>`:''}</div><div class="card-bottom">${flipped?'Click to return to question':'Think of your answer, then click to flip'} &nbsp; ⤾</div></button></div><div class="card-controls"><div class="center-controls"><button id="prev" aria-label="Previous card" ${idx===0?'disabled':''}>←</button><span class="counter">${idx+1} / ${deck.length}</span><button id="next" aria-label="Next card" ${idx===deck.length-1?'disabled':''}>→</button></div><div class="rating"><button id="again" class="danger" ${!flipped?'disabled':''}>↺ Study again</button><button id="familiar" class="success" ${!flipped?'disabled':''}>✓ Got it</button></div></div><div class="below-card">${source(c)}<div class="keys"><kbd>Space</kbd> flip &nbsp;<kbd>←</kbd><kbd>→</kbd> navigate</div></div>`:`<div class="panel empty"><h2>No cards in this view</h2><p class="muted">Try all cards, another topic, or star cards to collect them here.</p><button data-action="clear-filter" class="primary">Show all cards</button></div>`}${topic>=0?`<div class="panel topic-quiz"><span class="badge">${Math.min(12,CARDS.filter(c=>c.topic===topic).length)} questions</span><h2>Quick quiz: ${esc(TOPICS[topic])}</h2><p class="muted">Practice this topic with multiple choice or short typed answers.</p><div class="toolbar-group"><button class="primary" id="topic-quiz">Start topic quiz →</button><button data-mode-link="fill">Fill in the blank</button></div></div>`:`<div class="tip"><div><strong>Practice the final’s likely format</strong><p>Try a 28-question mock with a 90-minute timer and a review of your missed answers.</p></div><button data-mode-link="test">Open practice tests →</button></div>`}`;
 $('#filter').value=filter;
 $('#filter').onchange=e=>{filter=e.target.value;rebuild();renderFlash();};
 $('#shuffle').onclick=()=>{deck=shuffled(deck);idx=0;flipped=false;renderFlash();toast('Cards shuffled');};
 if($('#topic-quiz'))$('#topic-quiz').onclick=()=>{startLearn('choice');mode='learn';render();};
 if(c){$('#flip').onclick=()=>{flipped=!flipped;renderFlash();};$('#star').onclick=()=>{saved.cards[c.id]={...state(c),star:!state(c).star};persist();if(filter==='star')rebuild();renderFlash();};$('#prev').onclick=()=>advance(-1);$('#next').onclick=()=>advance(1);$('#again').onclick=()=>rateFlash(false);$('#familiar').onclick=()=>rateFlash(true);}
}
function advance(d){idx=Math.max(0,Math.min(deck.length-1,idx+d));flipped=false;renderFlash();}
function rateFlash(ok){const c=deck[idx],s={...state(c)};s.seen++;if(!ok){s.streak=0;s.misses++;s.due=Date.now();}else if(!s.due)s.due=Date.now()+600000;saved.cards[c.id]=s;persist();if(idx<deck.length-1)advance(1);else{flipped=false;toast('End of this deck. Use Learn to test your recall.');renderFlash();}}
function openTopic(nextTopic){
  topic=nextTopic;filter='all';rebuild();learn=null;fill=null;match=null;mode='flash';render();
}
$('#topics').onclick=e=>{const button=e.target.closest('[data-topic]');if(button)openTopic(Number(button.dataset.topic));};
$('#tabs').onclick=e=>{const button=e.target.closest('[data-mode]');if(button)switchMode(button.dataset.mode);};
$('#workspace').addEventListener('click',e=>{
  if(e.target.closest('[data-action="clear-filter"]')){filter='all';rebuild();render();}
});
document.addEventListener('keydown',e=>{if(/INPUT|TEXTAREA|SELECT|BUTTON|A/.test(e.target.tagName)||mode!=='flash')return;if(e.code==='Space'){e.preventDefault();$('#flip')?.click();}if(e.key==='ArrowRight')advance(1);if(e.key==='ArrowLeft')advance(-1);});
function handleChoiceShortcut(event) {
  if (event.defaultPrevented || event.repeat || event.isComposing ||
      event.altKey || event.ctrlKey || event.metaKey ||
      event.target.closest('input, textarea, select, [contenteditable]')) return;

  const key = event.key.toLowerCase();
  const optionIndex = ['a', 'b', 'c', 'd'].indexOf(key);
  if (mode === 'learn' && learn?.kind === 'choice') {
    if (optionIndex >= 0 && !learn.answered) {
      const option = $(`[data-choice="${optionIndex}"]`);
      if (!option) return;
      event.preventDefault();
      option.click();
      $('#learn-next')?.focus({preventScroll:true});
    } else if (key === 'enter' && learn.answered && !event.target.closest('button, a')) {
      const next = $('#learn-next');
      if (!next) return;
      event.preventDefault();
      next.click();
    }
  }

  if (mode === 'test' && test && !test.done) {
    const question = event.target.closest('.test-q[data-single-choice]');
    if (!question) return;
    if (optionIndex >= 0) {
      const option = question.querySelector(`[data-test-option="${optionIndex}"]`);
      if (!option) return;
      event.preventDefault();
      option.click();
      option.focus({preventScroll:true});
    } else if (key === 'enter' && question.querySelector('[aria-pressed="true"]')) {
      const next = question.nextElementSibling;
      if (!next?.matches('.test-q')) return;
      event.preventDefault();
      next.focus();
    }
  }
}
document.addEventListener('keydown', handleChoiceShortcut);

function choiceSet(c){const same=CARDS.filter(x=>x.group===c.group&&x.a!==c.a);const other=CARDS.filter(x=>x.topic===c.topic&&x.a!==c.a);const seen=new Set([c.a]),wrong=[];for(const x of [...shuffled(same),...shuffled(other),...shuffled(CARDS)]){if(!seen.has(x.a)){seen.add(x.a);wrong.push(x.a);}if(wrong.length===3)break;}return shuffled([c.a,...wrong]);}
function priorityCards(){return shuffled(CARDS.filter(c=>topic<0||c.topic===topic)).sort((a,b)=>{const rank=c=>{const s=state(c);return (s.misses>0&&s.streak<2?0:s.seen&&s.due<=Date.now()?1:!s.seen?2:3);};return rank(a)-rank(b);});}
function startLearn(kind){const pool=priorityCards(),cards=pickFresh(pool,Math.min(12,pool.length),recent.learn);recent.learn=cards.map(c=>c.id);learnVariant=(learnVariant+1)%3;learn={kind,variant:learnVariant,queue:recent.learn.slice(),pos:0,correct:0,attempts:0,answered:false,shown:false,choices:null};renderLearn();}
function renderLearn(){if(!learn){$('#workspace').innerHTML=`<div class="panel"><span class="badge">Up to 12 fresh cards</span><h2 style="margin-top:16px">Recall it before you reveal it.</h2><p class="muted">${topic<0?'All topics':esc(TOPICS[topic])}. Each round rotates away from the questions you just saw. Misses still return at the end so you can correct them.</p><div class="toolbar-group" style="margin-top:24px"><button class="primary" id="learn-choice">Start multiple choice →</button><button id="learn-write">Write from memory</button></div></div><div class="tip"><div><strong>Build confidence with retrieval.</strong><p>Two correct recalls mark a card confident. A miss resets it. Review again when it is due; “Got it” on a flashcard doesn’t count as a tested recall.</p></div></div>`;$('#learn-choice').onclick=()=>startLearn('choice');$('#learn-write').onclick=()=>startLearn('write');return;}
if(learn.pos>=learn.queue.length){$('#workspace').innerHTML=`<div class="panel empty"><span class="badge">Round complete</span><h2>You put in the work.</h2><p class="muted">${learn.correct} correct across ${learn.attempts} attempts, including retries.<br>Come back to these cards later for another recall check.</p><div class="toolbar-group" style="justify-content:center"><button class="primary" id="learn-another">Another round</button><button data-mode-link="plan">See study plan</button></div></div>`;$('#learn-another').onclick=()=>startLearn(learn.kind);return;}
const c=CARDS[learn.queue[learn.pos]],prompt=learn.variant===1&&c.blank?c.blank:c.q;if(!learn.choices)learn.choices=choiceSet(c);$('#workspace').innerHTML=`<div class="toolbar"><span><strong>${learn.kind==='write'?'Written recall':'Multiple choice'}</strong> <span class="muted small">· ${learn.pos+1} / ${learn.queue.length}</span></span><button id="end-learn">End round</button></div><div class="progress-track"><span style="width:${learn.pos/learn.queue.length*100}%"></span></div><div class="panel"><span class="badge">${esc(TOPICS[c.topic])}</span><h2 id="learn-prompt" tabindex="-1" style="margin-top:20px">${esc(prompt)}</h2>${learn.kind==='choice'?`<div class="options">${learn.choices.map((o,i)=>`<button data-choice="${i}" class="option ${learn.answered?(o===c.a?'correct':o===learn.selected?'wrong':''):''}" ${learn.answered?'disabled':''}><span class="muted">${String.fromCharCode(65+i)}.</span> &nbsp;${esc(o)}</button>`).join('')}</div>`:`<label for="recall-input" class="small muted">Write what you remember. Then compare the key ideas.</label><textarea class="input" id="recall-input" rows="3" placeholder="Your answer…" ${learn.shown?'readonly':''}>${esc(learn.typed||'')}</textarea>${!learn.shown?'<button class="primary" id="show-answer">Compare with answer</button>':''}`}${learn.answered||learn.shown?`<div class="feedback ${learn.answered&&!learn.ok?'miss':''}"><strong>${learn.answered?(learn.ok?'Correct — keep it going.':'Keep this one in rotation.'):'Compare the key ideas, not the exact wording.'}</strong><p><b>${esc(c.a)}</b></p><p>${esc(c.why)}</p>${source(c)}<div>${learn.answered?'<button class="primary" id="learn-next">Continue →</button>':'<button class="danger" id="write-miss">Missed a key idea</button> <button class="success" id="write-correct">I recalled it correctly</button>'}</div></div>`:''}</div><p class="small muted">${learn.kind==='write'?'Written answers are self-checked against the reference answer.':'Keyboard: A–D to answer. Enter after feedback to continue.'}</p>`;
$('#end-learn').onclick=()=>{learn=null;renderLearn();};document.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{if(learn.answered)return;learn.selected=learn.choices[Number(b.dataset.choice)];answerLearn(learn.selected===c.a);});if($('#show-answer'))$('#show-answer').onclick=()=>{learn.typed=$('#recall-input').value;learn.shown=true;renderLearn();};if($('#write-miss')){$('#write-miss').onclick=()=>answerLearn(false);$('#write-correct').onclick=()=>answerLearn(true);}if($('#learn-next'))$('#learn-next').onclick=()=>{learn.pos++;learn.answered=false;learn.shown=false;learn.typed='';learn.choices=null;learn.selected=null;renderLearn();if(learn.kind==='choice')$('#learn-prompt')?.focus({preventScroll:true});};}
function answerLearn(ok){if(!learn||learn.answered)return;learn.answered=true;learn.ok=ok;learn.attempts++;if(ok)learn.correct++;else learn.queue.push(learn.queue[learn.pos]);recall(CARDS[learn.queue[learn.pos]],ok);renderLearn();}
function fillPool(){
  const cards=shuffled(CARDS.filter(c=>topic<0||c.topic===topic));
  const prompts=cards.map(c=>({id:c.id,key:`${c.id}:0`,prompt:c.blank || c.q+' ____'}));
  const alternates=cards.filter(c=>c.blank).map(c=>({id:c.id,key:`${c.id}:1`,prompt:c.q+' ____'}));
  return [...prompts,...alternates];
}
function startFill(){
  const questions=pickFresh(fillPool(),fillConfig.count,recent.fill,x=>x.key);
  recent.fill=questions.map(x=>x.key);
  fill={questions,pos:0,correct:0,answered:false,typed:''};
  renderFill();
}
function renderFill(){if(!fill){$('#workspace').innerHTML=`<div class="panel"><span class="badge">Category mini quiz</span><h2 style="margin-top:16px">Fill in the blank from memory.</h2><p class="muted">${topic<0?'Mixed topics':esc(TOPICS[topic])}. Choose 7–10 questions. The checker accepts the reference answer and common variants. Review the explanation if you used different wording.</p><div class="range-control"><div><label for="fill-count">Questions this round</label><span><strong id="fill-count-value">${fillConfig.count}</strong> questions</span></div><input id="fill-count" type="range" min="7" max="10" step="1" value="${fillConfig.count}"><div class="range-labels"><span>7</span><span>8</span><span>9</span><span>10</span></div></div><button class="primary" id="start-fill">Start fill-in quiz →</button></div>`;const range=$('#fill-count'),value=$('#fill-count-value');range.oninput=()=>{fillConfig.count=Number(range.value);value.textContent=range.value;};$('#start-fill').onclick=startFill;return;}if(fill.pos>=fill.questions.length){$('#workspace').innerHTML=`<div class="panel empty"><span class="badge">Fill-in round complete</span><div class="result-score">${fill.correct}<span style="font-size:24px;color:var(--muted)"> / ${fill.questions.length}</span></div><h2>Keep retrieving without the answer bank.</h2><p class="muted">The next round will use different cards or alternate prompts from this category.</p><div class="toolbar-group" style="justify-content:center"><button class="primary" id="fill-again">Try new questions →</button><button data-mode-link="flash">Review flashcards</button></div></div>`;$('#fill-again').onclick=startFill;return;}const item=fill.questions[fill.pos],c=CARDS[item.id];$('#workspace').innerHTML=`<div class="toolbar"><strong>Fill in the blank <span class="small muted">· ${fill.pos+1} / ${fill.questions.length}</span></strong><button id="end-fill">End round</button></div><div class="progress-track"><span style="width:${fill.pos/fill.questions.length*100}%"></span></div><div class="panel"><span class="badge">${esc(TOPICS[c.topic])}</span><h2 style="margin-top:20px">${esc(item.prompt)}</h2><label class="small muted" for="fill-answer">Type the missing term or answer</label><input class="input" id="fill-answer" autocomplete="off" placeholder="Your answer…" value="${esc(fill.typed)}" ${fill.answered?'readonly':''}>${fill.answered?`<div class="feedback ${fill.ok?'':'miss'}"><strong>${fill.ok?'Correct.':'Review this one.'}</strong><p>Your answer: ${esc(fill.typed||'No answer')}</p><p><b>Reference answer: ${esc(c.a)}</b></p><p>${esc(c.why)}</p>${source(c)}<button class="primary" id="fill-next">Continue →</button></div>`:'<button class="primary" id="check-fill">Check answer</button>'}</div>`;$('#end-fill').onclick=()=>{fill=null;renderFill();};if(!fill.answered){$('#fill-answer').oninput=e=>fill.typed=e.target.value;$('#fill-answer').onkeydown=e=>{if(e.key==='Enter')$('#check-fill').click();};$('#check-fill').onclick=()=>{fill.typed=$('#fill-answer').value.trim();fill.ok=isAnswer(c,fill.typed);fill.answered=true;if(fill.ok)fill.correct++;recall(c,fill.ok);renderFill();};}else $('#fill-next').onclick=()=>{fill.pos++;fill.answered=false;fill.typed='';renderFill();};}
function startMatch(){const eligible=CARDS.filter(c=>c.a.length<115&&c.q.length<200),candidates=topic<0?shuffled(eligible):[...shuffled(eligible.filter(c=>c.topic===topic)),...shuffled(eligible.filter(c=>c.topic!==topic))],cards=pickFresh(candidates,matchConfig.count,recent.match,c=>c.a);recent.match=cards.map(c=>c.id);match={cards,right:shuffled(cards),found:[],left:null,wrong:0,start:Date.now()};renderMatch();}
function renderMatch(){if(!match){$('#workspace').innerHTML=`<div class="panel"><span class="badge">Fresh pairs every round</span><h2 style="margin-top:16px">Connect the question to the answer.</h2><p class="muted">Choose a question on the left, then its answer on the right. New rounds prioritize fresh prompts. Other topics can fill the round if this topic runs short.</p><div class="range-control"><div><label for="match-count">Pairs this round</label><span><strong id="match-count-value">${matchConfig.count}</strong> pairs</span></div><input id="match-count" type="range" min="6" max="10" step="1" value="${matchConfig.count}"><div class="range-labels"><span>6</span><span>7</span><span>8</span><span>9</span><span>10</span></div></div><button class="primary" id="start-match">Start ${matchConfig.count}-pair match →</button></div>`;const range=$('#match-count'),value=$('#match-count-value'),start=$('#start-match');range.oninput=()=>{matchConfig.count=Number(range.value);value.textContent=range.value;start.textContent=`Start ${range.value}-pair match →`;};start.onclick=startMatch;return;}const complete=match.found.length===match.cards.length;if(complete&&!match.finished)match.finished=Date.now();$('#workspace').innerHTML=`<div class="toolbar"><strong>${match.found.length} / ${match.cards.length} matched <span class="small muted">· ${match.wrong} ${match.wrong===1?'miss':'misses'}</span></strong>${complete?'':'<button id="new-match">New round</button>'}</div>${complete?`<div class="panel match-complete"><span class="badge">Round complete</span><h2>All connected.</h2><p class="muted">You matched ${match.cards.length} pairs in ${Math.round((match.finished-match.start)/1000)} seconds with ${match.wrong} ${match.wrong===1?'miss':'misses'}.</p><div class="toolbar-group"><button class="primary" id="new-match">Try again with new pairs →</button><button id="match-setup">Change pair count</button><button data-mode-link="learn">Practice recall</button></div></div>`:''}<div class="match-grid"><div class="match-column">${match.cards.map(c=>`<button data-left="${c.id}" class="${match.found.includes(c.id)?'matched':match.left===c.id?'chosen':''}" ${match.found.includes(c.id)?'disabled':''} aria-pressed="${match.left===c.id}">${match.found.includes(c.id)?'✓ ':''}${esc(c.q)}</button>`).join('')}</div><div class="match-column">${match.right.map(c=>`<button data-right="${c.id}" class="${match.found.includes(c.id)?'matched':''}" ${match.found.includes(c.id)?'disabled':''}>${match.found.includes(c.id)?'✓ ':''}${esc(c.a)}</button>`).join('')}</div></div><p class="small muted" style="margin-top:18px">Matching is a warm-up. Use Learn, Fill in Blank, or Practice test to build recall.</p>`;$('#new-match').onclick=()=>{startMatch();$('#workspace').scrollIntoView({block:'start'});};if($('#match-setup'))$('#match-setup').onclick=()=>{match=null;renderMatch();};document.querySelectorAll('[data-left]').forEach(b=>b.onclick=()=>{match.left=Number(b.dataset.left);renderMatch();});document.querySelectorAll('[data-right]').forEach(b=>b.onclick=()=>{if(match.left===null){toast('Choose a question on the left first.');return;}const n=Number(b.dataset.right);if(n===match.left){match.found.push(n);match.left=null;renderMatch();}else{match.wrong++;toast('Not that pair — try again.');renderMatch();}});}
const EXAM = { count: 28, minutes: 90, starts: Date.parse('2026-12-08T14:00:00-05:00') };
const TYPE_LABEL = {choice:'Multiple choice', multi:'Select all that apply', tf:'True / False', fill:'Fill in the blank', match:'Matching'};
const FORMATS = {mixed:'Final mix (all question types)', 'mcq-match':'Multiple choice + 7 matching', mcq:'Multiple choice only', fill:'Fill in the blank only', multi:'Select all that apply only', tf:'True / False only'};
const normalize = s => String(s).normalize('NFKD').toLowerCase().replace(/χ/g,'chi').replace(/[^a-z0-9]/g,'');
function isAnswer(card, typed) {
  const value = normalize(typed);
  return Boolean(value) && [card.a, ...card.aliases].some(answer => normalize(answer) === value);
}
function roundPool(cards) {
  const buckets = shuffled(TOPICS.map((_, topicIndex) => shuffled(cards.filter(c => c.topic === topicIndex))));
  const ordered = [];
  while (buckets.some(bucket => bucket.length)) {
    for (const bucket of buckets) if (bucket.length) ordered.push(bucket.shift());
  }
  return ordered;
}
function buildTest(count, format) {
  const used = new Set(), lastRound = new Set(recent.test);
  // Allocate narrow question types first, then balance ordinary questions across the topics.
  const pool = roundPool(CARDS);
  const questions = [];
  function add(cards, limit, type, uniqueBy) {
    const picked = pickFresh(cards.filter(c => !used.has(c.id)), limit, recent.test, uniqueBy);
    for (const card of picked) {
      used.add(card.id);
      questions.push({id:card.id, type, prompt:type==='fill' ? (card.blank || card.q + ' ____') : card.q,
        correct:[card.a], why:card.why, options:type==='choice' ? choiceSet(card) : []});
    }
  }
  function addVariants(type, limit) {
    const variants = shuffled(CLOSED_VARIANTS.filter(v => v.type === type && !used.has(v.cardId)));
    const previous = new Set(type === format ? (recent[type] || []) : []);
    const ordered = variants.sort((a,b) => Number(previous.has(a.prompt) || lastRound.has(a.cardId)) - Number(previous.has(b.prompt) || lastRound.has(b.cardId)));
    const picked = ordered.slice(0,limit);
    for (const variant of picked) {
      used.add(variant.cardId);
      questions.push({id:variant.cardId, type, prompt:variant.prompt, correct:variant.correct,
        why:variant.why, options:shuffled([...variant.correct,...variant.wrong])});
    }
    recent[type] = picked.map(v => v.prompt);
  }
  if (format === 'multi' || format === 'tf') addVariants(format,count);
  if (format === 'mixed') {
    addVariants('multi',3);
    addVariants('tf',3);
  }
  if (format === 'mixed' || format === 'mcq-match') {
    const stats = pool.filter(c => c.group === 'stats');
    const others = pool.filter(c => c.group !== 'stats' && c.a.length < 90);
    add(stats,3,'match',c => normalize(c.a));
    add(others,7-questions.filter(q=>q.type==='match').length,'match',c => normalize(c.a));
  }
  const blanks = pool.filter(c => c.blank || c.a.length <= 40);
  const preferredBlanks = [...blanks.filter(c => c.blank), ...blanks.filter(c => !c.blank)];
  if (format === 'mixed' || format === 'fill') add(preferredBlanks,format === 'fill' ? count : 5,'fill');
  if (format === 'mixed') {
    add(pool.filter(c => c.topic === TOPICS.length-1),2,'choice');
  }
  if (['mixed','mcq-match','mcq'].includes(format)) add(pool,count-questions.length,'choice');
  recent.test = questions.map(q => q.id);
  return shuffled(questions);
}
function startTest(timed, mock = false) {
  const format = mock ? 'mixed' : testConfig.format;
  const count = mock ? EXAM.count : testConfig.count;
  const questions = buildTest(count, format);
  const start = Date.now();
  test = {
    questions, answers:{}, done:false, start, timed, mock, format, count,
    deadline:timed ? start + EXAM.minutes * 60000 : 0,
    bank:shuffled(questions.filter(q => q.type==='match').map(q => q.correct[0]))
  };
  clearInterval(timer);
  timer = setInterval(() => {
    if (test.done) return;
    if ($('#time-left')) $('#time-left').textContent = testTime();
    if (test.deadline && Date.now() >= test.deadline) {
      submitTest();
      toast('Time is up. Your practice test has been scored.');
    }
  },1000);
  renderTest();
  $('#workspace').scrollIntoView({block:'start'});
  $('.test-q')?.focus({preventScroll:true});
}
function testTime() {
  const seconds = Math.max(0,Math.floor((test.deadline ? test.deadline-Date.now() : Date.now()-test.start)/1000));
  return String(Math.floor(seconds/60)).padStart(2,'0') + ':' + String(seconds%60).padStart(2,'0');
}
function renderTestSetup() {
  const last = saved.tests.at(-1);
  const smallBank = testConfig.format === 'multi' || testConfig.format === 'tf';
  const size = CLOSED_VARIANTS.filter(v => v.type === testConfig.format).length;
  const counts = smallBank ? Array.from({length:size-3},(_,i) => i+4) : Array.from({length:31},(_,i) => i+20);
  if (!counts.includes(testConfig.count)) testConfig.count = smallBank ? size : EXAM.count;
  $('#workspace').innerHTML = `
    <div class="panel exam-panel">
      <div class="eyebrow">EXAM REHEARSAL</div><h2>Mock final</h2>
      <p class="muted">28 questions in 90 minutes, based on the review slides’ estimate of twice the midterm. Mixes all five question types and reviews your answers after submission.</p>
      <button class="primary" id="start-mock">Start timed mock final →</button>
    </div>
    <div class="panel"><h2>Build a practice test</h2>
      <div class="test-builder">
        <label>Question type<select id="test-format">${Object.entries(FORMATS).map(([key,label])=>`<option value="${key}" ${key===testConfig.format?'selected':''}>${label}</option>`).join('')}</select></label>
        <label>Number of questions<select id="test-count">${counts.map(n=>`<option value="${n}" ${n===testConfig.count?'selected':''}>${n} questions</option>`).join('')}</select></label>
      </div>
      ${smallBank ? `<p class="muted small">This format has ${size} authored questions. Choose Final mix for a longer test.</p>` : '<p class="muted small">Tests draw from the post-midterm material and topics shown on the midterm. Each practice item is worth one point.</p>'}
      <div class="toolbar-group"><button class="primary" id="start-untimed">Start practice →</button><button id="start-timed">Start with timer</button></div>
      ${last ? `<p class="small muted">Last practice: ${last.score}/${last.total}</p>` : ''}
    </div>`;
  $('#test-format').onchange = e => {testConfig.format = e.target.value; renderTestSetup(); $('#test-format').focus();};
  $('#test-count').onchange = e => testConfig.count = Number(e.target.value);
  $('#start-mock').onclick = () => startTest(true,true);
  $('#start-untimed').onclick = () => startTest(false);
  $('#start-timed').onclick = () => startTest(true);
}
function testControl(q) {
  const answer = test.answers[q.id];
  const id = 'answer-' + q.id;
  if (q.type === 'match') {
    return `<label for="${id}">Match to the answer bank</label><select id="${id}" data-test-input="${q.id}">
      <option value="">Choose an answer…</option>${test.bank.map(a=>`<option value="${esc(a)}" ${answer===a?'selected':''}>${esc(a)}</option>`).join('')}</select>`;
  }
  if (q.type === 'fill') {
    return `<label for="${id}">Type the missing answer</label><input class="input" id="${id}" data-test-input="${q.id}" autocomplete="off" value="${esc(answer || '')}" placeholder="Your answer…">`;
  }
  if (q.type === 'multi') {
    return `<div class="options">${q.options.map((a,i)=>`<label class="option multi-option"><input type="checkbox" data-test-multi="${q.id}" data-option="${i}" ${answer?.includes(a)?'checked':''}> ${esc(a)}</label>`).join('')}</div>`;
  }
  return `<div class="options">${q.options.map((a,i)=>`<button data-test-id="${q.id}" data-test-option="${i}" class="option ${answer===a?'selected':''}" aria-pressed="${answer===a}"><span class="muted">${String.fromCharCode(65+i)}.</span> ${esc(a)}</button>`).join('')}</div>`;
}
function renderTest() {
  if (!test) return renderTestSetup();
  if (test.done) return renderTestResults();
  const total = test.questions.length;
  const details = test.bank.length ? `The ${test.bank.length} matching prompts share ${test.bank.length} unique answers.` : '';
  $('#workspace').innerHTML = `
    <div class="toolbar"><strong>${test.mock?'Mock final':'Practice test'} <span class="muted small">· ${total} questions</span></strong><span class="timer">${test.timed?'Remaining':'Elapsed'} <span id="time-left">${testTime()}</span></span></div>
    ${details ? `<p class="small muted">${details}</p>` : ''}
    ${test.questions.some(q => q.type === 'choice' || q.type === 'tf') ? '<p class="small muted">Focus a single-answer question, then press A–D to select an option and Enter to move on.</p>' : ''}
    ${test.questions.map((q,i)=>`<section class="panel test-q" tabindex="-1" ${['choice','tf'].includes(q.type)?'data-single-choice':''}><div class="small muted">QUESTION ${i+1} OF ${total} · ${TYPE_LABEL[q.type]}</div><h3>${esc(q.prompt)}</h3>${testControl(q)}</section>`).join('')}
    <div class="panel"><p id="answered-count"></p><button class="primary" id="submit-test">Submit and see results →</button></div>`;
  document.querySelectorAll('[data-test-id]').forEach(button => button.onclick = () => {
    const id = Number(button.dataset.testId);
    const question = test.questions.find(q => q.id === id);
    test.answers[id] = question.options[Number(button.dataset.testOption)];
    for (const option of document.querySelectorAll(`[data-test-id="${id}"]`)) {
      option.classList.toggle('selected',option===button);
      option.setAttribute('aria-pressed',String(option===button));
    }
    updateAnswered();
  });
  document.querySelectorAll('[data-test-input]').forEach(input => input.oninput = () => {
    test.answers[input.dataset.testInput] = input.value;
    updateAnswered();
  });
  document.querySelectorAll('[data-test-multi]').forEach(input => input.onchange = () => {
    const id = Number(input.dataset.testMulti);
    const question = test.questions.find(q => q.id === id);
    test.answers[id] = [...document.querySelectorAll(`[data-test-multi="${id}"]:checked`)].map(option => question.options[Number(option.dataset.option)]);
    updateAnswered();
  });
  $('#submit-test').onclick = submitTest;
  updateAnswered();
}
function updateAnswered() {
  const count = Object.values(test.answers).filter(answer => Array.isArray(answer) ? answer.length : answer.trim()).length;
  $('#answered-count').textContent = `${count}/${test.questions.length} answered. Unanswered questions are marked incorrect.`;
}
function gradeQuestion(question, answer) {
  if (question.type === 'multi') {
    return Array.isArray(answer) && answer.length === question.correct.length && question.correct.every(a => answer.includes(a));
  }
  return question.type === 'fill' ? isAnswer(CARDS[question.id],answer || '') : question.correct[0] === answer;
}
function submitTest() {
  if (!test || test.done) return;
  test.done = true;
  clearInterval(timer);
  for (const q of test.questions) {
    q.ok = gradeQuestion(q,test.answers[q.id]);
    recall(CARDS[q.id],q.ok);
  }
  saved.tests.push({date:Date.now(),score:test.questions.filter(q=>q.ok).length,total:test.questions.length});
  saved.tests = saved.tests.slice(-30);
  persist();
  mode = 'test';
  render();
  $('#workspace').scrollIntoView({block:'start'});
}
function renderTestResults() {
  const total = test.questions.length;
  const score = test.questions.filter(q=>q.ok).length;
  const retry = {timed:test.timed,mock:test.mock};
  const breakdown = TOPICS.map((name,id) => {
    const questions = test.questions.filter(q => CARDS[q.id].topic === id);
    return questions.length ? `<span>${esc(name)} <strong>${questions.filter(q=>q.ok).length}/${questions.length}</strong></span>` : '';
  }).join('');
  $('#workspace').innerHTML = `<div class="panel"><span class="badge">Practice complete</span><div class="result-score">${score}<span class="muted small"> / ${total}</span></div>
    <h2>${Math.round(score/total*100)}% correct</h2><div class="test-meta">${breakdown}</div>
    <div class="toolbar-group"><button class="primary" id="retry-test">Try new questions →</button><button id="new-test">Change test setup</button><button id="retry-misses">Learn missed concepts</button></div>
    </div><div class="panel"><h2>Answer review</h2>
    ${test.questions.map((q,i) => {
      const answer = test.answers[q.id];
      return `<div class="review-row"><div class="small muted">${TYPE_LABEL[q.type]}</div><h3>${q.ok?'✓':'↺'} ${i+1}. ${esc(q.prompt)}</h3><p class="${q.ok?'':'error-text'}">Your answer: ${esc((Array.isArray(answer)?answer.join(', '):answer)||'No answer')}</p><p><strong>Correct answer: ${esc(q.correct.join(', '))}</strong></p><p class="muted">${esc(q.why)}</p>${source(CARDS[q.id])}</div>`;
    }).join('')}</div>`;
  $('#retry-test').onclick = () => startTest(retry.timed,retry.mock);
  $('#new-test').onclick = () => {test=null; renderTestSetup();};
  $('#retry-misses').onclick = () => {
    const misses = test.questions.filter(q=>!q.ok).map(q=>q.id);
    if (!misses.length) return toast('No missed questions. Try another test to review more topics.');
    learn = {kind:'choice',queue:misses,pos:0,correct:0,attempts:0,answered:false,shown:false,choices:null};
    switchMode('learn');
    $('#workspace').scrollIntoView({block:'start'});
  };
}
function renderPlan() {
  const steps = [
    ['Review the new material','Use the post-midterm decks, then take a topic quiz. Explain why the wrong options are wrong.'],
    ['Practice choosing the statistical test','For each case, name the pairing, number of conditions and scale before naming the test.'],
    ['Take a mock final','Set aside 90 minutes and work from memory. Use the topic scores to plan your next round.'],
    ['Do a short exam-day review','Revisit starred and due cards, then check Canvas for the room and bring your laptop.']
  ];
  $('#workspace').innerHTML = `<section class="panel exam-panel"><div class="eyebrow">FALL 2026</div><h2>Final exam guide</h2>
    <p><strong>Tuesday, December 8 at 2 p.m. ET</strong></p><p class="muted">The review slides describe an in-person, closed-book exam in Canvas with LockDown Browser. They estimate roughly double the midterm’s question count and time. Check Canvas for the room and any updates.</p>
    <p class="muted">The final is partially cumulative. Use the actual midterm topics for the first half and review the post-midterm slides and pre-lecture material for the second half.</p>
    <button class="primary" data-mode-link="test">Open mock final →</button></section>
    <div class="plan-grid">${steps.map(([title,detail],i)=>`<section class="day-card"><h3>${title}</h3><p>${detail}</p><label class="checkline"><input type="checkbox" data-plan="${i}" ${saved.plan[i]?'checked':''}>Mark complete</label></section>`).join('')}</div>
    <section class="panel stats-reference"><h2>Statistical test selection</h2><p class="muted">Choose the row by pairing and number of conditions. Choose the column by the outcome and the normality assumption.</p>
    <div class="table-scroll" tabindex="0" aria-label="Course statistical test table"><table><thead><tr><th scope="col">Groups</th><th scope="col">Numeric, normal</th><th scope="col">Ordinal or nonnormal numeric</th><th scope="col">Binary</th></tr></thead><tbody>
    <tr><th scope="row">Two independent</th><td>Unpaired t-test</td><td>Mann–Whitney</td><td>Fisher’s exact</td></tr>
    <tr><th scope="row">Two paired</th><td>Paired t-test</td><td>Wilcoxon</td><td>McNemar’s</td></tr>
    <tr><th scope="row">3+ independent</th><td>ANOVA</td><td>Kruskal–Wallis</td><td>Chi-square</td></tr>
    <tr><th scope="row">3+ paired</th><td>Repeated-measures ANOVA</td><td>Friedman</td><td>Cochran’s Q</td></tr>
    <tr><th scope="row">Relationship between two variables</th><td>Pearson correlation</td><td>Spearman correlation</td><td>Cramer’s V</td></tr>
    <tr><th scope="row">Prediction with one predictor</th><td>Linear or nonlinear regression</td><td>Nonparametric regression</td><td>Logistic regression</td></tr>
    </tbody></table></div><p class="muted small">Course comparison chart from Final Review slides 11–14. The midterm also used chi-square to test association between categorical variables.</p><button data-study-topic="9">Drill test selection →</button></section>
    <section class="panel"><h2>Recall by topic</h2><div class="topic-progress">${TOPICS.map((name,i)=>{
      const cards=CARDS.filter(c=>c.topic===i), correct=cards.filter(c=>state(c).streak>=2).length;
      return `<button data-study-topic="${i}">${esc(name)}<small>${correct}/${cards.length} with two correct recalls</small><div class="progress-track" style="margin:10px 0 0"><span style="width:${correct/cards.length*100}%"></span></div></button>`;
    }).join('')}</div></section>`;
  document.querySelectorAll('[data-plan]').forEach(input => input.onchange = () => {saved.plan[input.dataset.plan]=input.checked; persist();});
  document.querySelectorAll('[data-study-topic]').forEach(button => button.onclick = () => openTopic(Number(button.dataset.studyTopic)));
}
$('#workspace').addEventListener('click',e=>{const m=e.target.closest('[data-mode-link]')?.dataset.modeLink;if(m)switchMode(m);});
if(document.modelContext?.registerTool){for(const tool of [{name:'get_study_progress',description:'Read card review counts and current study mode.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true},execute:()=>({total:CARDS.length,reviewed:CARDS.filter(c=>state(c).seen>0).length,confident:CARDS.filter(c=>state(c).streak>=2).length,mode,topic})},{name:'open_study_mode',description:'Open flashcards, Learn, fill-in-the-blank, matching, practice test setup, or study plan. Does not answer questions or mark them complete.',inputSchema:{type:'object',properties:{mode:{type:'string',enum:['flash','learn','fill','match','test','plan']}},required:['mode'],additionalProperties:false},execute:input=>{if(!input||!['flash','learn','fill','match','test','plan'].includes(input.mode))throw new Error('Invalid study mode');switchMode(input.mode);return{mode};}}]){try{Promise.resolve(document.modelContext.registerTool(tool)).catch(()=>{});}catch{}}}

$('#export').onclick=()=>{const b=new Blob([JSON.stringify({version:2,deck:'itis3140-final',...saved},null,2)],{type:'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='itis3140-final-progress.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);toast('Progress backup downloaded');};
$('#import').onchange=async e=>{try{const d=JSON.parse(await e.target.files[0].text());if(d.version!==2||d.deck!=='itis3140-final'||!d.cards||!d.plan||!Array.isArray(d.tests))throw Error();const clean={cards:{},plan:{},tests:d.tests.filter(x=>typeof x.date==='number'&&typeof x.score==='number').slice(-30)};for(const c of CARDS){const x=d.cards[c.id];if(x)clean.cards[c.id]={seen:Math.max(0,Number(x.seen)||0),streak:Math.max(0,Number(x.streak)||0),misses:Math.max(0,Number(x.misses)||0),star:x.star===true,due:Math.max(0,Number(x.due)||0)};}for(let i=0;i<4;i++)clean.plan[i]=d.plan[i]===true;saved=clean;persist();rebuild();learn=null;fill=null;match=null;render();toast('Progress restored');}catch{toast('Could not restore. Choose a Study Lab final progress backup.');}e.target.value='';};
const nyDate = new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const examDay = timestamp => {
  const parts = Object.fromEntries(nyDate.formatToParts(timestamp).map(({type,value})=>[type,value]));
  return Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day));
};
const days = (examDay(EXAM.starts)-examDay(Date.now())) / 86400000;
$('#days').textContent = days > 0 ? days : 'Final';
$('#daylabel').textContent = days === 1 ? 'day to go' : days > 1 ? 'days to go' : days === 0 ? 'exam day' : 'Dec 8';
$('#deck-summary').textContent=`${CARDS.length} cards · ${TOPICS.length} topics`;
rebuild();render();persist();
