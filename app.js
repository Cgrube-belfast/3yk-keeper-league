(function(){
const L=window.LEAGUE;
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const f2=n=>n.toFixed(2);
const pct=(w,l)=>w+l?(w/(w+l)).toFixed(3).replace(/^0/,''):'.000';
const ord=n=>{const s=['th','st','nd','rd'],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);};
const CHAMP_ROUNDS=['Quarterfinal','Semifinal','Final','3rd Place','5th Place'];

// ---------- build game index ----------
const games=[];
L.seasons.forEach(s=>{
  const M=s.managers;
  s.reg.forEach(g=>games.push({y:s.year,wk:g.w,type:'reg',rd:'Week '+g.w,ta:g.a,tb:g.b,a:M[g.a],b:M[g.b],as:g.as,bs:g.bs}));
  s.po.forEach(g=>games.push({y:s.year,wk:g.w,type:CHAMP_ROUNDS.includes(g.rd)?'po':'cons',rd:g.rd,ta:g.a,tb:g.b,a:M[g.a],b:M[g.b],as:g.as,bs:g.bs}));
});
games.forEach(g=>{const aw=g.as>g.bs;g.w=aw?g.a:g.b;g.l=aw?g.b:g.a;g.tw=aw?g.ta:g.tb;g.tl=aw?g.tb:g.ta;g.ws=Math.max(g.as,g.bs);g.ls=Math.min(g.as,g.bs);g.m=g.ws-g.ls;g.tot=g.as+g.bs;});
games.sort((x,y)=>x.y-y.y||x.wk-y.wk);
const managers=Object.keys(L.managers);
const current=new Set(Object.values(L.seasons[L.seasons.length-1].managers).filter(m=>!L.managers[m].left));
const isOG=m=>!!(L.managers[m]&&L.managers[m].original);
const ogTag=m=>isOG(m)?' <span class="og" title="Original member: in the league every season since 2014">OG</span>':'';
const mgrSorted=[...managers].sort((a,b)=>(current.has(b)-current.has(a))||a.localeCompare(b));
const titles={},finals={},thirds={},lasts={},apps={},seasonsPlayed={};
managers.forEach(m=>{titles[m]=[];finals[m]=[];thirds[m]=[];lasts[m]=[];apps[m]=0;seasonsPlayed[m]=[]});
const done=L.seasons.filter(s=>!s.in_progress);const live=L.seasons.find(s=>s.in_progress);
L.seasons.forEach(s=>{const M=s.managers;
  if(!s.in_progress){titles[M[s.champion]].push(s.year);finals[M[s.runner_up]].push(s.year);thirds[M[s.third]].push(s.year);
  lasts[M[s.standings[s.standings.length-1].team]].push(s.year);}
  Object.keys(s.seeds).forEach(t=>apps[M[t]]++);
  Object.values(M).forEach(m=>seasonsPlayed[m].push(s.year));
});
// ---------- live-season status (s.next = games still to be played) ----------
const nextGame=(s,rd)=>(s.next||[]).find(g=>g.rd===rd);
const nextLabel=(s,g)=>`${esc(s.managers[g.a])} vs ${esc(s.managers[g.b])}`;
const liveHead=s=>{const f=nextGame(s,'Final'),t=nextGame(s,'3rd Place');return f?`Final (week ${f.w}): ${nextLabel(s,f)}${t?' · 3rd place: '+nextLabel(s,t):''}`:'';};
function liveResult(s,t){
  const n=(s.next||[]).find(g=>g.a===t||g.b===t),seed=s.seeds[t]?' ('+s.seeds[t]+' seed)':'';
  if(n)return '<span class="livetag">LIVE</span> '+(n.rd==='Final'?'In the final':'In the '+n.rd.toLowerCase()+' game')+seed;
  const f=s.po.find(g=>/^\d+th Place$/.test(g.rd)&&(g.a===t||g.b===t));
  if(f){const p=parseInt(f.rd);return ord((f.as>f.bs)===(f.a===t)?p:p+1)+' place'+seed;}
  if(!s.seeds[t])return 'Regular season done';
  return '<span class="livetag">LIVE</span> In playoffs'+seed;
}
const teamTag=(t,y)=>`<span class="team">${esc(t)}</span>`;
const mlink=m=>`<a class="mlink" href="#manager/${encodeURIComponent(m)}">${esc(m)}</a>`;

// ---------- filter ----------
let filter='reg';
const FL={reg:'Regular season',po:'Playoffs',all:'All games'};
const pass=g=>filter==='all'||g.type===filter;
function filterBar(){return `<div class="seg" role="tablist">${Object.entries(FL).map(([k,v])=>`<button class="${k===filter?'on':''}" data-f="${k}">${v}</button>`).join('')}</div><p class="note">${filter==='po'?'Championship bracket only (quarterfinals through 5th place game).':filter==='all'?'Regular season, playoffs and consolation games.':'Regular-season games only.'}</p>`}
document.addEventListener('click',e=>{const b=e.target.closest('[data-f]');if(b){filter=b.dataset.f;route();}});

function gameRow(g,opt={}){
  return `<tr><td>${g.y}</td><td class="muted">${esc(g.rd)}</td><td>${mlink(g.w)} <span class="tn">${esc(g.tw)}</span></td><td class="num win">${f2(g.ws)}</td><td class="num">${f2(g.ls)}</td><td>${mlink(g.l)} <span class="tn">${esc(g.tl)}</span></td>${opt.extra?`<td class="num strong">${opt.extra(g)}</td>`:''}</tr>`;
}
function gameTable(list,extraHead,extra){return `<div class="tw"><table><thead><tr><th>Year</th><th>Round</th><th>Winner</th><th class="num">Pts</th><th class="num">Pts</th><th>Loser</th>${extraHead?`<th class="num">${extraHead}</th>`:''}</tr></thead><tbody>${list.map(g=>gameRow(g,{extra})).join('')}</tbody></table></div>`}
function card(title,body,cls=''){return `<section class="card ${cls}"><h3>${title}</h3>${body}</section>`}

// ---------- records helpers ----------
function mgrTotals(list){
  const T={};managers.forEach(m=>T[m]={w:0,l:0,pf:0,pa:0,g:0});
  list.forEach(g=>{T[g.a].pf+=g.as;T[g.a].pa+=g.bs;T[g.b].pf+=g.bs;T[g.b].pa+=g.as;T[g.a].g++;T[g.b].g++;T[g.w].w++;T[g.l].l++;});
  return T;
}
function streaks(list){
  const res=[];const by={};
  list.forEach(g=>{[g.a,g.b].forEach(m=>{(by[m]=by[m]||[]).push({g,win:g.w===m})})});
  Object.entries(by).forEach(([m,arr])=>{let cur=null,start=0;
    for(let i=0;i<=arr.length;i++){const v=i<arr.length?arr[i].win:null;
      if(v!==cur){if(cur!==null&&i-start>=2)res.push({m,win:cur,n:i-start,from:arr[start].g,to:arr[i-1].g});cur=v;start=i;}}});
  return res;
}
const span=(a,b)=>a.y===b.y?`${a.y} wk ${a.wk}–${b.wk}`:`${a.y} wk ${a.wk} – ${b.y} wk ${b.wk}`;


// ---------- NFL player scoring (league scoring applied to NFL game stats) ----------
const P=L.players||{};
const pgames=[];Object.entries(P).forEach(([y,v])=>v.games.forEach(g=>pgames.push({...g,y:+y})));
const dBy=d=>d?`${mlink(d[0])} <span class="tn">R${d[1]}${d[2]?' keeper':''}</span>`:'<span class="muted">Undrafted</span>';
function pgTable(arr,showYear=true){return `<div class="tw"><table><thead><tr>${showYear?'<th>Year</th>':''}<th>Wk</th><th>Player</th><th class="num">Pts</th><th>Stat line</th><th>Drafted by</th></tr></thead><tbody>${arr.map(g=>`<tr>${showYear?`<td>${g.y}</td>`:''}<td class="muted">${g.wk}</td><td><b>${esc(g.pl)}</b> <span class="tn">${g.pos} · ${esc(g.tm)} vs ${esc(g.opp)}</span></td><td class="num strong">${f2(g.pts)}</td><td class="small">${esc(g.line)}</td><td>${dBy(g.d)}</td></tr>`).join('')}</tbody></table></div>`}
function psTable(arr){return `<div class="tw"><table><thead><tr><th>#</th><th>Player</th><th class="num">Pts</th><th class="num">GP</th><th class="num">Per game</th><th>Drafted by</th></tr></thead><tbody>${arr.map((p,i)=>`<tr><td class="muted">${i+1}</td><td><b>${esc(p.pl)}</b> <span class="tn">${p.pos} · ${esc(p.tm)}</span></td><td class="num strong">${f2(p.pts)}</td><td class="num">${p.gp}</td><td class="num">${(p.pts/p.gp).toFixed(1)}</td><td>${dBy(p.d)}</td></tr>`).join('')}</tbody></table></div>`}
const POSN={QB:'QB',RB:'RB',WR:'WR',TE:'TE',K:'K'};
const PNOTE=`<p class="note">Calculated by applying our league scoring (PPR, 4-pt passing TDs, per-game yardage bonuses, −2 fumbles lost, 1 pt per 10 FG yards) to NFL game stats from nflverse, regular-season fantasy weeks only (weeks 1–16 through 2020, 1–17 since 2021). May differ slightly from Yahoo; pick sixes thrown aren't included. "Drafted by" is the team that drafted the player in our draft that year, not necessarily who started him that week. Team defenses aren't included.</p>`;

// ---------- views ----------
function viewHome(){
  const reg=games.filter(g=>g.type==='reg');
  const final=games.filter(g=>g.rd==='Final');
  const tl=managers.filter(m=>titles[m].length).sort((a,b)=>titles[b].length-titles[a].length||Math.min(...titles[a])-Math.min(...titles[b]));
  const closestFinal=[...final].sort((a,b)=>a.m-b.m)[0];
  const hi=[...games].sort((a,b)=>b.ws-a.ws)[0];
  const blow=[...reg].sort((a,b)=>b.m-a.m)[0];
  const close=[...reg].sort((a,b)=>a.m-b.m)[0];
  const T=mgrTotals(reg);const best=managers.filter(m=>current.has(m)&&T[m].g>=50).sort((a,b)=>T[b].w/T[b].g-T[a].w/T[a].g)[0];
  const champs=(live?`<tr class="live"><td class="strong">${live.year}</td><td colspan="4"><span class="livetag">LIVE</span> ${liveHead(live)||'Playoffs in progress · seeds: '+Object.entries(live.seeds).sort((a,b)=>a[1]-b[1]).map(([t,n])=>n+'. '+esc(live.managers[t])).join(', ')}</td></tr>`:'')+[...done].reverse().map(s=>{const M=s.managers;const f=final.find(g=>g.y===s.year);
    return `<tr><td class="strong">${s.year}</td><td>🏆 ${mlink(M[s.champion])} <span class="tn">${esc(s.champion)}</span></td><td>${mlink(M[s.runner_up])}</td><td>${mlink(M[s.third])}</td><td class="num muted">${f2(f.ws)}–${f2(f.ls)}</td></tr>`}).join('');
  return `<div class="hero"><div><div class="kicker">3 Year Keeper League · Est. 2014</div><h1>League History</h1><p>${done.length} seasons${live?' + '+live.year+' in progress':''} · ${games.length.toLocaleString()} games · ${managers.length} managers all-time</p></div></div>
  <div class="tiles">
   <a class="tile" href="#manager/${encodeURIComponent(tl[0])}"><span class="lbl">Most titles</span><span class="big">${esc(tl[0])}</span><span class="sub">${titles[tl[0]].length} · ${titles[tl[0]].join(', ')}</span></a>
   <a class="tile" href="#records"><span class="lbl">Highest score ever</span><span class="big">${f2(hi.ws)}</span><span class="sub">${esc(hi.w)} · ${hi.y} ${esc(hi.rd)}</span></a>
   <a class="tile" href="#records"><span class="lbl">Biggest blowout</span><span class="big">+${f2(blow.m)}</span><span class="sub">${esc(blow.w)} over ${esc(blow.l)} · ${blow.y}</span></a>
   <a class="tile" href="#records"><span class="lbl">Closest final</span><span class="big">${f2(closestFinal.m)}</span><span class="sub">${esc(closestFinal.w)} over ${esc(closestFinal.l)} · ${closestFinal.y}</span></a>
   <a class="tile" href="#records"><span class="lbl">Closest game</span><span class="big">${f2(close.m)}</span><span class="sub">${esc(close.w)} over ${esc(close.l)} · ${close.y}</span></a>
   <a class="tile" href="#standings"><span class="lbl">Best career win % · current manager</span><span class="big">${esc(best)}</span><span class="sub">${T[best].w}-${T[best].l} · ${pct(T[best].w,T[best].l)} (reg. season)</span></a>
  </div>
  <div class="grid2">
   ${card('Champions',`<div class="tw"><table><thead><tr><th>Year</th><th>Champion</th><th>Runner-up</th><th>3rd</th><th class="num">Final</th></tr></thead><tbody>${champs}</tbody></table></div>`)}
   ${card('Title count',`<div class="tw"><table><thead><tr><th>Manager</th><th class="num">Titles</th><th class="num">Finals</th><th>Years won</th></tr></thead><tbody>${managers.filter(m=>titles[m].length||finals[m].length).sort((a,b)=>titles[b].length-titles[a].length||(finals[b].length+titles[b].length)-(finals[a].length+titles[a].length)).map(m=>`<tr><td>${mlink(m)}</td><td class="num strong">${titles[m].length}</td><td class="num">${titles[m].length+finals[m].length}</td><td class="muted">${titles[m].join(', ')||'—'}</td></tr>`).join('')}</tbody></table></div><p class="note">Finals = championship games played (won + lost).</p>`)}
  </div>`;
}

function viewStandings(){
  const list=games.filter(pass);const T=mgrTotals(list);
  const rows=managers.filter(m=>T[m].g).sort((a,b)=>T[b].w/T[b].g-T[a].w/T[a].g||T[b].w-T[a].w).map((m,i)=>{const t=T[m];
    return `<tr class="${current.has(m)?'':'former'}"><td class="num muted">${i+1}</td><td>${mlink(m)}${ogTag(m)}${current.has(m)?'':' <span class="badge">former</span>'}</td><td class="num">${seasonsPlayed[m].length}</td><td class="num strong">${t.w}-${t.l}</td><td class="num">${pct(t.w,t.l)}</td><td class="num">${t.pf.toFixed(0)}</td><td class="num">${(t.pf/t.g).toFixed(1)}</td><td class="num">${(t.pa/t.g).toFixed(1)}</td><td class="num">${apps[m]}</td><td class="num strong">${titles[m].length}</td><td class="num">${lasts[m].length}</td></tr>`}).join('');
  return `<h2>All-Time Standings</h2>${filterBar()}
  ${card('Career records',`<div class="tw"><table class="sortable"><thead><tr><th>#</th><th>Manager</th><th class="num">Seasons</th><th class="num">W-L</th><th class="num">Win %</th><th class="num">PF</th><th class="num">PF/g</th><th class="num">PA/g</th><th class="num">Playoffs</th><th class="num">Titles</th><th class="num">Last place</th></tr></thead><tbody>${rows}</tbody></table></div><p class="note"><span class="og">OG</span> = original member, in the league every season since 2014. Click a column header to sort. Playoff appearances, titles and last places count every season regardless of the filter.</p>`)}`;
}

function viewAverages(){
  // regular season only; a live season counts once its regular season is over (seeds are set)
  const S=L.seasons.filter(s=>!s.in_progress||Object.keys(s.seeds).length);const ys=new Set(S.map(s=>s.year));
  const reg=games.filter(g=>g.type==='reg'&&ys.has(g.y));
  const avg=(a,f)=>a.length?a.reduce((t,x)=>t+f(x),0)/a.length:0;
  const d1=n=>n.toFixed(1),sg=n=>{const t=n.toFixed(1);return +t>0?'+'+t:+t===0?'0.0':t;};
  const G=a=>({n:a.length,pts:avg(a,g=>g.tot/2),win:avg(a,g=>g.ws),loss:avg(a,g=>g.ls),m:avg(a,g=>g.m),close:a.filter(g=>g.m<10).length/(a.length||1),blow:a.filter(g=>g.m>=40).length/(a.length||1)});
  const p0=n=>Math.round(n*100)+'%';
  const gh='<th class="num">Pts / team</th><th class="num">Winner</th><th class="num">Loser</th><th class="num">Margin</th><th class="num">Under 10</th><th class="num">40+</th>';
  const gc=x=>`<td class="num strong">${d1(x.pts)}</td><td class="num">${d1(x.win)}</td><td class="num">${d1(x.loss)}</td><td class="num">${d1(x.m)}</td><td class="num">${p0(x.close)}</td><td class="num">${p0(x.blow)}</td>`;
  const A=G(reg);
  const by=S.map(s=>({y:s.year,...G(reg.filter(g=>g.y===s.year))}));
  const hiY=[...by].sort((a,b)=>b.pts-a.pts)[0],loY=[...by].sort((a,b)=>a.pts-b.pts)[0];
  // one row per team per season
  const R=[];S.forEach(s=>s.standings.forEach((r,i,all)=>R.push({m:s.managers[r.team],y:s.year,w:r.w,l:r.l,g:r.w+r.l,pf:r.pf,pa:r.pa,seed:s.seeds[r.team],fin:s.in_progress?null:r.rank,champ:!s.in_progress&&s.champion===r.team,last:!s.in_progress&&i===all.length-1})));
  const T=a=>{const g=a.reduce((t,r)=>t+r.g,0),sum=k=>a.reduce((t,r)=>t+r[k],0);return {n:a.length,w:avg(a,r=>r.w),l:avg(a,r=>r.l),pct:pct(sum('w'),sum('l')),pfs:avg(a,r=>r.pf),pf:sum('pf')/g,pa:sum('pa')/g,d:(sum('pf')-sum('pa'))/g};};
  const po=T(R.filter(r=>r.seed));
  const MIN=3;
  const rows=managers.map(m=>{const a=R.filter(r=>r.m===m);if(!a.length)return null;const f=a.filter(r=>r.fin);const mg=reg.filter(g=>g.a===m||g.b===m);
    return {m,...T(a),fin:f.length?avg(f,r=>r.fin):null,wb:avg(mg.filter(g=>g.w===m),g=>g.m),lb:avg(mg.filter(g=>g.l===m),g=>g.m)};}).filter(Boolean)
    .sort((a,b)=>(b.n>=MIN)-(a.n>=MIN)||b.w-a.w||b.d-a.d);
  const mrow=r=>`<tr class="${current.has(r.m)?'':'former'}"><td>${mlink(r.m)}${current.has(r.m)?'':' <span class="badge">former</span>'}</td><td class="num">${r.n}</td><td class="num strong">${d1(r.w)}</td><td class="num">${d1(r.l)}</td><td class="num">${r.pfs.toFixed(0)}</td><td class="num">${d1(r.pf)}</td><td class="num">${d1(r.pa)}</td><td class="num strong">${sg(r.d)}</td><td class="num">${d1(r.wb)}</td><td class="num">${d1(r.lb)}</td><td class="num">${r.fin?d1(r.fin):'—'}</td></tr>`;
  const groups=[['Champions',r=>r.champ],['1 seeds',r=>r.seed===1],['Playoff teams',r=>r.seed],['6 seeds (last one in)',r=>r.seed===6],['Missed the playoffs',r=>!r.seed],['Last place',r=>r.last]];
  const types=[['Regular season',reg],['Playoffs',games.filter(g=>g.type==='po')],['Finals only',games.filter(g=>g.rd==='Final')],['Consolation',games.filter(g=>g.type==='cons')]];
  const yr0=S[0].year,yr1=S[S.length-1].year;
  return `<h2>League Averages</h2><p class="note">Regular season, ${yr0}–${yr1}, unless a table says otherwise. Seasons had 13 games through 2020 and 14 since 2021.</p>
  <div class="tiles">
   <div class="tile"><span class="lbl">Average score</span><span class="big">${d1(A.pts)}</span><span class="sub">per team, per game</span></div>
   <div class="tile"><span class="lbl">Average margin</span><span class="big">${d1(A.m)}</span><span class="sub">${d1(A.win)} to ${d1(A.loss)}</span></div>
   <div class="tile"><span class="lbl">Average playoff team</span><span class="big">${d1(po.w)} wins</span><span class="sub">${d1(po.pf)} points per game</span></div>
   <a class="tile" href="#season/${hiY.y}"><span class="lbl">Highest-scoring season</span><span class="big">${hiY.y}</span><span class="sub">${d1(hiY.pts)} per team, per game</span></a>
   <a class="tile" href="#season/${loY.y}"><span class="lbl">Lowest-scoring season</span><span class="big">${loY.y}</span><span class="sub">${d1(loY.pts)} per team, per game</span></a>
  </div>
  <div class="grid2">
   ${card('Manager averages',`<div class="tw"><table class="sortable"><thead><tr><th>Manager</th><th class="num">Seasons</th><th class="num">Wins / season</th><th class="num">Losses / season</th><th class="num">PF / season</th><th class="num">PF/g</th><th class="num">PA/g</th><th class="num">Diff / game</th><th class="num">Avg win by</th><th class="num">Avg loss by</th><th class="num">Avg finish</th></tr></thead><tbody>${rows.map(mrow).join('')}</tbody></table></div><p class="note">Diff / game = points for minus points against. Managers with fewer than ${MIN} seasons are listed at the bottom. Average finish counts completed seasons only. Click a column header to sort.</p>`,'wide')}
   ${card('Season by season',`<div class="tw"><table class="sortable"><thead><tr><th>Year</th>${gh}</tr></thead><tbody>${[...by].reverse().map(x=>`<tr><td><a href="#season/${x.y}">${x.y}</a></td>${gc(x)}</tr>`).join('')}</tbody><tfoot><tr class="final"><td class="strong">All</td>${gc(A)}</tr></tfoot></table></div><p class="note">Under 10 and 40+ = share of games decided by fewer than 10 points, or by 40 or more.</p>`)}
   ${card('What it takes',`<div class="tw"><table><thead><tr><th>Average for</th><th class="num">Wins</th><th class="num">Win %</th><th class="num">PF/g</th><th class="num">Diff / game</th></tr></thead><tbody>${groups.map(([n,f])=>{const x=T(R.filter(f));return `<tr><td>${n}</td><td class="num strong">${d1(x.w)}</td><td class="num">${x.pct}</td><td class="num">${d1(x.pf)}</td><td class="num">${sg(x.d)}</td></tr>`}).join('')}</tbody></table></div><p class="note">Each group's regular-season numbers. Champions and last place count completed seasons only.</p>`)}
   ${card('Regular season vs. playoffs',`<div class="tw"><table><thead><tr><th>Games</th><th class="num">Played</th>${gh}</tr></thead><tbody>${types.map(([n,a])=>{const x=G(a);return `<tr><td>${n}</td><td class="num">${x.n}</td>${gc(x)}</tr>`}).join('')}</tbody></table></div>`,'wide')}
  </div>`;
}

function viewRecords(){
  const list=games.filter(pass);
  const top=(arr,k,dir,n=10)=>[...arr].sort((a,b)=>dir*(a[k]-b[k])).slice(0,n);
  const scores=[];list.forEach(g=>{scores.push({m:g.a,t:g.ta,s:g.as,o:g.b,os:g.bs,g});scores.push({m:g.b,t:g.tb,s:g.bs,o:g.a,os:g.as,g})});
  const scoreTable=arr=>`<div class="tw"><table><thead><tr><th>Year</th><th>Round</th><th>Manager</th><th class="num">Score</th><th>vs</th><th class="num">Opp</th></tr></thead><tbody>${arr.map(x=>`<tr><td>${x.g.y}</td><td class="muted">${esc(x.g.rd)}</td><td>${mlink(x.m)} <span class="tn">${esc(x.t)}</span></td><td class="num strong">${f2(x.s)}</td><td>${mlink(x.o)}</td><td class="num">${f2(x.os)}</td></tr>`).join('')}</tbody></table></div>`;
  const st=streaks(list);
  const stTable=arr=>`<div class="tw"><table><thead><tr><th>Manager</th><th class="num">Games</th><th>Span</th></tr></thead><tbody>${arr.map(x=>`<tr><td>${mlink(x.m)}</td><td class="num strong">${x.n}</td><td class="muted">${span(x.from,x.to)}</td></tr>`).join('')}</tbody></table></div>`;
  // season records (from standings, regular season)
  const srows=[];L.seasons.forEach(s=>s.standings.forEach(r=>srows.push({y:s.year,m:s.managers[r.team],t:r.team,...r,g:r.w+r.l})));
  const sTable=(arr,col,fmt)=>`<div class="tw"><table><thead><tr><th>Year</th><th>Manager</th><th class="num">Record</th><th class="num">${col}</th><th class="num">Finish</th></tr></thead><tbody>${arr.map(r=>`<tr><td>${r.y}</td><td>${mlink(r.m)} <span class="tn">${esc(r.t)}</span></td><td class="num">${r.w}-${r.l}</td><td class="num strong">${fmt(r)}</td><td class="num">${L.seasons.find(x=>x.year===r.y).in_progress?'—':ord(r.rank)}</td></tr>`).join('')}</tbody></table></div>`;
  return `<h2>Record Book</h2>${filterBar()}
  <div class="grid2">
   ${card('Closest wins',gameTable(top(list,'m',1),'Margin',g=>f2(g.m)))}
   ${card('Biggest blowouts',gameTable(top(list,'m',-1),'Margin',g=>'+'+f2(g.m)))}
   ${card('Highest scores',scoreTable(top(scores,'s',-1)))}
   ${card('Lowest scores',scoreTable(top(scores,'s',1)))}
   ${card('Highest-scoring games',gameTable(top(list,'tot',-1),'Total',g=>f2(g.tot)))}
   ${card('Highest score in a loss',scoreTable(top(scores.filter(x=>x.s<x.os),'s',-1)))}
   ${card('Lowest score in a win',scoreTable(top(scores.filter(x=>x.s>x.os),'s',1)))}
   ${card('Longest win streaks',stTable(st.filter(x=>x.win).sort((a,b)=>b.n-a.n).slice(0,10)))}
   ${card('Longest losing streaks',stTable(st.filter(x=>!x.win).sort((a,b)=>b.n-a.n).slice(0,10)))}
  </div>
  <h2 class="sub2">Player single-game records <span class="muted small">(league scoring, NFL players)</span></h2>
  <div class="grid2">
   ${card('Best single games, all time',pgTable([...pgames].sort((a,b)=>b.pts-a.pts).slice(0,15)),'wide')}
   ${Object.keys(POSN).map(p=>card('Best '+p+' games',pgTable([...pgames].filter(g=>g.pos===p).sort((a,b)=>b.pts-a.pts).slice(0,5)))).join('')}
   ${card('Best single game each season',pgTable(Object.keys(P).sort().reverse().map(y=>({...[...P[y].games].sort((a,b)=>b.pts-a.pts)[0],y:+y}))),'wide')}
  </div>${PNOTE}
  <h2 class="sub2">Single-season records <span class="muted small">(regular season)</span></h2>
  <div class="grid2">
   ${card('Most wins in a season',sTable([...srows].sort((a,b)=>b.w/b.g-a.w/a.g||b.w-a.w).slice(0,10),'Win %',r=>pct(r.w,r.l)))}
   ${card('Fewest wins in a season',sTable([...srows].sort((a,b)=>a.w/a.g-b.w/b.g||a.pf-b.pf).slice(0,10),'Win %',r=>pct(r.w,r.l)))}
   ${card('Most points per game',sTable([...srows].sort((a,b)=>b.pf/b.g-a.pf/a.g).slice(0,10),'PF/g',r=>(r.pf/r.g).toFixed(1)))}
   ${card('Fewest points per game',sTable([...srows].sort((a,b)=>a.pf/a.g-b.pf/b.g).slice(0,10),'PF/g',r=>(r.pf/r.g).toFixed(1)))}
   ${card('Unluckiest (most points against / game)',sTable([...srows].sort((a,b)=>b.pa/b.g-a.pa/a.g).slice(0,10),'PA/g',r=>(r.pa/r.g).toFixed(1)))}
   ${card('Most roster moves',sTable([...srows].sort((a,b)=>b.moves-a.moves).slice(0,10),'Moves',r=>r.moves))}
  </div>
  <p class="note">Seasons before 2021 had 13 regular-season games; 2021 on had 14, so single-season tables rank by win % and points per game.</p>`;
}

let h2h={a:null,b:null};
function viewH2H(){
  const list=games.filter(pass);
  if(!h2h.a){h2h.a=mgrSorted[0];h2h.b=mgrSorted[1];}
  const opts=sel=>mgrSorted.map(m=>`<option ${m===sel?'selected':''}>${esc(m)}</option>`).join('');
  const A=h2h.a,B=h2h.b;
  const gs=list.filter(g=>(g.a===A&&g.b===B)||(g.a===B&&g.b===A));
  const aw=gs.filter(g=>g.w===A).length,bw=gs.length-aw;
  const apts=gs.reduce((s,g)=>s+(g.a===A?g.as:g.bs),0),bpts=gs.reduce((s,g)=>s+(g.a===B?g.as:g.bs),0);
  const big=x=>[...gs].filter(g=>g.w===x).sort((p,q)=>q.m-p.m)[0];
  const summary=gs.length?`<div class="vs"><div class="side ${aw>bw?'lead':''}"><div class="nm">${esc(A)}</div><div class="rec">${aw}</div><div class="muted">${(apts/gs.length).toFixed(1)} pts/g</div>${big(A)?`<div class="small muted">Biggest win: +${f2(big(A).m)} (${big(A).y})</div>`:''}</div><div class="mid">vs<div class="small muted">${gs.length} game${gs.length>1?'s':''}</div></div><div class="side ${bw>aw?'lead':''}"><div class="nm">${esc(B)}</div><div class="rec">${bw}</div><div class="muted">${(bpts/gs.length).toFixed(1)} pts/g</div>${big(B)?`<div class="small muted">Biggest win: +${f2(big(B).m)} (${big(B).y})</div>`:''}</div></div>${gameTable([...gs].reverse())}`:`<p class="empty">${esc(A)} and ${esc(B)} never played each other${filter!=='all'?' in this view':''}.</p>`;
  // matrix
  const M={};list.forEach(g=>{const k=g.w+'|'+g.l;M[k]=(M[k]||0)+1;});
  const ms=mgrSorted.filter(m=>list.some(g=>g.a===m||g.b===m));
  const matrix=`<div class="tw"><table class="matrix"><thead><tr><th></th>${ms.map(m=>`<th class="rot"><span>${esc(m)}</span></th>`).join('')}</tr></thead><tbody>${ms.map(r=>`<tr><th class="rowh">${esc(r)}</th>${ms.map(c=>{if(r===c)return '<td class="self"></td>';const w=M[r+'|'+c]||0,l=M[c+'|'+r]||0;if(!w&&!l)return '<td class="none">·</td>';const cls=w>l?'pos':w<l?'neg':'even';return `<td class="${cls}"><a href="#h2h" data-pair="${esc(r)}|${esc(c)}">${w}-${l}</a></td>`}).join('')}</tr>`).join('')}</tbody></table></div><p class="note">Read across: the row manager's record against each column manager. Click any cell to see those games.</p>`;
  return `<h2>Head-to-Head</h2>${filterBar()}
  ${card('Matchup',`<div class="pick"><select id="ha">${opts(A)}</select><span>vs</span><select id="hb">${opts(B)}</select></div>${summary}`)}
  ${card('Every matchup',matrix)}`;
}
document.addEventListener('change',e=>{if(e.target.id==='ha'||e.target.id==='hb'){h2h[e.target.id==='ha'?'a':'b']=e.target.value;route();}
  if(e.target.id==='msel'){location.hash='manager/'+encodeURIComponent(e.target.value);}
  if(e.target.id==='ysel'){location.hash='season/'+e.target.value;}});
document.addEventListener('click',e=>{const a=e.target.closest('[data-pair]');if(a){e.preventDefault();[h2h.a,h2h.b]=a.dataset.pair.split('|');if(location.hash!=='#h2h')location.hash='h2h';else route();window.scrollTo(0,0);}});

function viewManager(m){
  if(!m||!L.managers[m])m=mgrSorted[0];
  const info=L.managers[m];
  const list=games.filter(pass);
  const mine=list.filter(g=>g.a===m||g.b===m);
  const w=mine.filter(g=>g.w===m).length,l=mine.length-w;
  const pf=mine.reduce((s,g)=>s+(g.a===m?g.as:g.bs),0);
  const opp={};mine.forEach(g=>{const o=g.a===m?g.b:g.a;opp[o]=opp[o]||{w:0,l:0};g.w===m?opp[o].w++:opp[o].l++;});
  const seasonRows=L.seasons.filter(s=>Object.values(s.managers).includes(m)).map(s=>{const t=Object.keys(s.managers).find(k=>s.managers[k]===m);const r=s.standings.find(x=>x.team===t);
    const res=s.in_progress?liveResult(s,t):s.champion===t?'🏆 Champion':s.runner_up===t?'Runner-up':s.third===t?'3rd place':s.seeds[t]?'Playoffs ('+s.seeds[t]+' seed)':'';
    const keepers=s.draft.filter(p=>p.k&&p.t===t).map(p=>esc(p.pl)+' <span class="muted">R'+p.r+'</span>').join(', ');
    return `<tr><td><a href="#season/${s.year}">${s.year}</a></td><td class="tn2">${esc(t)}</td><td class="num">${r.w}-${r.l}</td><td class="num">${f2(r.pf)}</td><td class="num strong">${s.in_progress?'—':ord(r.rank)}</td><td>${res}</td><td class="small">${keepers||'<span class="muted">—</span>'}</td></tr>`}).join('');
  const best=Object.entries(opp).filter(([,v])=>v.w+v.l>=3).sort((a,b)=>(b[1].w-b[1].l)-(a[1].w-a[1].l));
  const oppRows=Object.entries(opp).sort((a,b)=>(b[1].w/(b[1].w+b[1].l))-(a[1].w/(a[1].w+a[1].l))||b[1].w-a[1].w).map(([o,v])=>`<tr><td><a href="#h2h" data-pair="${esc(m)}|${esc(o)}">${esc(o)}</a></td><td class="num strong">${v.w}-${v.l}</td><td class="num">${pct(v.w,v.l)}</td></tr>`).join('');
  const hi=[...mine].map(g=>({g,s:g.a===m?g.as:g.bs})).sort((a,b)=>b.s-a.s)[0];
  const sel=`<select id="msel">${mgrSorted.map(x=>`<option ${x===m?'selected':''}>${esc(x)}</option>`).join('')}</select>`;
  const handIn=L.handoffs.filter(h=>h[1]===m).map(h=>`took over ${esc(h[0])}'s team in ${h[2]}`);
  const handOut=L.handoffs.filter(h=>h[0]===m).map(h=>`handed the team to ${esc(h[1])} in ${h[2]}`);
  return `<div class="mhead"><div><div class="kicker">Manager</div><h1>${esc(m)}${!current.has(m)?' <span class="badge">former</span>':''}</h1><p class="muted">${info.full_name?esc(info.full_name)+' · ':''}${info.role?esc(info.role)+' · ':''}Seasons ${esc(info.seasons)}${[...handIn,...handOut].length?' · '+[...handIn,...handOut].join('; '):''}</p></div>${sel}</div>
  ${filterBar()}
  <div class="tiles">
   <div class="tile"><span class="lbl">Record</span><span class="big">${w}-${l}</span><span class="sub">${pct(w,l)}</span></div>
   <div class="tile"><span class="lbl">Titles</span><span class="big">${titles[m].length}</span><span class="sub">${titles[m].join(', ')||'—'}</span></div>
   <div class="tile"><span class="lbl">Playoff trips</span><span class="big">${apps[m]}</span><span class="sub">of ${seasonsPlayed[m].length} seasons</span></div>
   <div class="tile"><span class="lbl">Points / game</span><span class="big">${mine.length?(pf/mine.length).toFixed(1):'—'}</span><span class="sub">${pf.toFixed(0)} total</span></div>
   ${hi?`<div class="tile"><span class="lbl">Career high</span><span class="big">${f2(hi.s)}</span><span class="sub">${hi.g.y} ${esc(hi.g.rd)}</span></div>`:''}
   ${best.length?`<div class="tile"><span class="lbl">Owns</span><span class="big">${esc(best[0][0])}</span><span class="sub">${best[0][1].w}-${best[0][1].l}</span></div>`:''}
  </div>
  <div class="grid2">
   ${card('Season by season',`<div class="tw"><table><thead><tr><th>Year</th><th>Team</th><th class="num">W-L</th><th class="num">PF</th><th class="num">Finish</th><th>Result</th><th>Keepers</th></tr></thead><tbody>${seasonRows}</tbody></table></div>`,'wide')}
   ${card('Record vs. every opponent',`<div class="tw"><table><thead><tr><th>Opponent</th><th class="num">W-L</th><th class="num">Win %</th></tr></thead><tbody>${oppRows}</tbody></table></div>`)}
   ${card('Biggest wins',gameTable(mine.filter(g=>g.w===m).sort((a,b)=>b.m-a.m).slice(0,5),'Margin',g=>'+'+f2(g.m)))}
   ${card('Worst losses',gameTable(mine.filter(g=>g.l===m).sort((a,b)=>b.m-a.m).slice(0,5),'Margin',g=>'-'+f2(g.m)))}
  </div>`;
}

function viewSeason(y){
  y=+y||L.seasons[L.seasons.length-1].year;const s=L.seasons.find(x=>x.year===y);if(!s)return viewSeason();
  const M=s.managers;
  const sel=`<select id="ysel">${[...L.seasons].reverse().map(x=>`<option ${x.year===y?'selected':''}>${x.year}</option>`).join('')}</select>`;
  const st=s.standings.map(r=>`<tr><td class="num strong">${ord(r.rank)}</td><td>${mlink(M[r.team])} ${r.team===s.champion?'🏆':''}</td><td class="tn2">${esc(r.team)}</td><td class="num">${r.w}-${r.l}</td><td class="num">${f2(r.pf)}</td><td class="num">${f2(r.pa)}</td><td class="num">${s.seeds[r.team]||''}</td><td class="num">${r.moves}</td></tr>`).join('');
  const order=['Quarterfinal','Semifinal','Final','3rd Place','5th Place','Consolation QF','Consolation SF','7th Place','9th Place','11th Place'];
  const po=[...s.po].sort((a,b)=>order.indexOf(a.rd)-order.indexOf(b.rd)).map(g=>{const aw=g.as>g.bs;return `<tr class="${g.rd==='Final'?'final':''}"><td>${esc(g.rd)}</td><td class="${aw?'strong':''}">${esc(M[g.a])} <span class="tn">${esc(g.a)}</span></td><td class="num ${aw?'win':''}">${f2(g.as)}</td><td class="num ${aw?'':'win'}">${f2(g.bs)}</td><td class="${aw?'':'strong'}">${esc(M[g.b])} <span class="tn">${esc(g.b)}</span></td></tr>`}).join('');
  const up=(s.next||[]).map(g=>`<tr><td>${esc(g.rd)} <span class="livetag">WK ${g.w}</span></td><td>${esc(M[g.a])} <span class="tn">${esc(g.a)}</span></td><td class="num muted">—</td><td class="num muted">—</td><td>${esc(M[g.b])} <span class="tn">${esc(g.b)}</span></td></tr>`).join('');
  const weeks=[...new Set(s.reg.map(g=>g.w))];
  const wk=weeks.map(w=>`<div class="wk"><div class="wkh">Week ${w}</div>${s.reg.filter(g=>g.w===w).map(g=>{const aw=g.as>g.bs;return `<div class="wg"><span class="${aw?'strong':''}">${esc(M[g.a])}</span><span class="num ${aw?'win':''}">${f2(g.as)}</span><span class="num ${aw?'':'win'}">${f2(g.bs)}</span><span class="${aw?'':'strong'}">${esc(M[g.b])}</span></div>`}).join('')}</div>`).join('');
  const rounds=Math.max(...s.draft.map(p=>p.r));
  const draftOrder=s.draft.filter(p=>p.r===1).map(p=>p.t);
  const dteams=[...new Set(s.draft.map(p=>p.t))];
  const draft=`<div class="tw"><table class="draft"><thead><tr><th>Rd</th>${draftOrder.concat(dteams.filter(t=>!draftOrder.includes(t))).slice(0,12).map((t,i)=>`<th>${i+1}</th>`).join('')}</tr></thead><tbody>${Array.from({length:rounds},(_,i)=>i+1).map(r=>`<tr><td class="muted">${r}</td>${s.draft.filter(p=>p.r===r).sort((a,b)=>a.p-b.p).map(p=>`<td class="${p.k?'kept':''}" title="${esc(p.t)}"><div>${esc(p.pl)}${p.k?' <b class="k">K</b>':''}</div><div class="tn">${esc(M[p.t])}</div></td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="note"><b class="k">K</b> = keeper. Columns are pick numbers within each round.</p>`;
  return `<div class="mhead"><div><div class="kicker">Season</div><h1>${y}</h1><p class="muted">${s.in_progress?'<span class="livetag">LIVE</span> '+(liveHead(s)||'Regular season final · playoffs in progress'):'Champion: '+esc(M[s.champion])+' ('+esc(s.champion)+')'}</p></div>${sel}</div>
  <div class="grid2">
   ${card(s.in_progress?'Regular-season standings':'Final standings',`<div class="tw"><table><thead><tr><th>${s.in_progress?'Rank':'Fin.'}</th><th>Manager</th><th>Team</th><th class="num">W-L</th><th class="num">PF</th><th class="num">PA</th><th class="num">Seed</th><th class="num">Moves</th></tr></thead><tbody>${st}</tbody></table></div>`,'wide')}
   ${card('Playoffs',po||up?`<div class="tw"><table><tbody>${up}${po}</tbody></table></div>`:'<p class="empty">Playoffs in progress. Results will be added after the final.</p>','wide')}
   ${card('Weekly results',`<div class="weeks">${wk}</div>`,'wide')}
   ${card('Draft board',draft,'wide')}
   ${P[y]?card(`Top single-game performances${P[y].thru<P[y].last?` <span class="muted small">(through week ${P[y].thru})</span>`:''}`,pgTable([...P[y].games].sort((a,b)=>b.pts-a.pts).slice(0,10),false),'wide'):''}
   ${P[y]?card('Best game by position',pgTable(Object.keys(POSN).map(p=>[...P[y].games].filter(g=>g.pos===p).sort((a,b)=>b.pts-a.pts)[0]).filter(Boolean),false),'wide'):''}
   ${P[y]?card('Top scorers (season total)',psTable(P[y].season.slice(0,10))):''}
   ${P[y]?card('Top scorers by position',['QB','RB','WR','TE','K'].map(p=>`<h4 class="small" style="margin:12px 0 2px 10px">${p}</h4>`+psTable(P[y].season.filter(x=>x.pos===p).slice(0,3))).join('')):''}
  </div>${P[y]?PNOTE:''}`;
}

function viewKeepers(){
  const rows=[];L.seasons.forEach(s=>s.draft.filter(p=>p.k).forEach(p=>rows.push({y:s.year,pl:p.pl,r:p.r,m:s.managers[p.t]})));
  const byP={};rows.forEach(r=>(byP[r.pl]=byP[r.pl]||[]).push(r));
  const last=L.seasons[L.seasons.length-1].year;
  const cur=rows.filter(r=>r.y===last).map(r=>{let n=1;while(byP[r.pl].some(x=>x.y===last-n))n++;return {...r,n}}).sort((a,b)=>b.n-a.n||a.r-b.r);
  const most=Object.entries(byP).sort((a,b)=>b[1].length-a[1].length).slice(0,15);
  const byM={};rows.forEach(r=>byM[r.m]=(byM[r.m]||0)+1);
  const years=[...L.seasons].reverse().filter(s=>s.draft.some(p=>p.k)).map(s=>{const by={};s.draft.filter(p=>p.k).forEach(p=>(by[s.managers[p.t]]=by[s.managers[p.t]]||[]).push(p));
    return `<details ${s.year===last?'open':''}><summary>${s.year} <span class="muted">· ${s.draft.filter(p=>p.k).length} keepers</span></summary><div class="tw"><table><tbody>${Object.keys(by).sort().map(m=>`<tr><td>${mlink(m)}</td><td>${by[m].sort((a,b)=>a.r-b.r).map(p=>esc(p.pl)+' <span class="muted">R'+p.r+'</span>').join(' · ')}</td></tr>`).join('')}</tbody></table></div></details>`}).join('');
  return `<h2>Keepers</h2>
  <div class="grid2">
   ${card(`${last} keepers &amp; consecutive years kept`,`<div class="tw"><table><thead><tr><th>Player</th><th>Manager</th><th class="num">Round</th><th class="num">Years in a row</th><th>${last+1}</th></tr></thead><tbody>${cur.map(r=>`<tr><td>${esc(r.pl)}</td><td>${mlink(r.m)}</td><td class="num">${r.r}</td><td class="num ${r.n>=2?'strong':''}">${r.n}</td><td>${r.n>=2?'<span class="out">Not eligible</span>':'<span class="ok">1 year left</span>'}</td></tr>`).join('')}</tbody></table></div><p class="note">Keepers cost the round they were originally drafted in, and that round stays with the player through trades. Players may be kept out of the draft for at most 3 consecutive years (drafted once, then kept up to 2 straight years). Status assumes the player is still rostered; any player drafted in ${last} and not kept can be kept for up to 2 more years.</p>`)}
   ${card('Most-kept players',`<div class="tw"><table><thead><tr><th>Player</th><th class="num">Times</th><th>Kept by</th></tr></thead><tbody>${most.map(([p,a])=>`<tr><td>${esc(p)}</td><td class="num strong">${a.length}</td><td class="small">${a.map(r=>`${r.y} ${esc(r.m)}`).join(' · ')}</td></tr>`).join('')}</tbody></table></div>`)}
   ${card('Keepers used by manager',`<div class="tw"><table><thead><tr><th>Manager</th><th class="num">Keepers</th></tr></thead><tbody>${Object.entries(byM).sort((a,b)=>b[1]-a[1]).map(([m,n])=>`<tr><td>${mlink(m)}</td><td class="num">${n}</td></tr>`).join('')}</tbody></table></div><p class="note">2015–${last}. 2014 was the first draft, with no keepers.</p>`)}
   ${card('Keepers by year',years,'wide')}
  </div>`;
}

// ---------- sortable tables ----------
document.addEventListener('click',e=>{const th=e.target.closest('table.sortable th');if(!th)return;const tb=th.closest('table').tBodies[0];const i=[...th.parentNode.children].indexOf(th);const asc=th.dataset.asc!=='1';th.parentNode.querySelectorAll('th').forEach(x=>delete x.dataset.asc);th.dataset.asc=asc?'1':'0';
  const val=td=>{const t=td.textContent.trim();const m=t.match(/^[+-]?[\d.]+/);return m&&!/[a-z]/i.test(t.split(' ')[0].replace(/^[+-]?[\d.]+-?\d*/,''))?parseFloat(t):t.toLowerCase()};
  [...tb.rows].sort((a,b)=>{const x=val(a.cells[i]),y=val(b.cells[i]);return (x>y?1:x<y?-1:0)*(asc?1:-1)}).forEach(r=>tb.appendChild(r));});

// ---------- router ----------
const NAV=[['home','Home'],['standings','All-Time'],['averages','Averages'],['records','Records'],['h2h','Head-to-Head'],['manager','Managers'],['season','Seasons'],['keepers','Keepers']];
function route(){
  const [p,arg]=(location.hash.slice(1)||'home').split('/');const a=arg&&decodeURIComponent(arg);
  const v={home:viewHome,standings:viewStandings,averages:viewAverages,records:viewRecords,h2h:viewH2H,manager:()=>viewManager(a),season:()=>viewSeason(a),keepers:viewKeepers}[p]||viewHome;
  $('#nav').innerHTML=NAV.map(([k,t])=>`<a href="#${k}" class="${k===p||(p===''&&k==='home')?'on':''}">${t}</a>`).join('');
  $('#app').innerHTML=v();
}
window.addEventListener('hashchange',()=>{route();window.scrollTo(0,0)});
route();
})();
