'use strict';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), f=(n,d=2)=>Number.isFinite(n)?n.toLocaleString(undefined,{maximumFractionDigits:d,minimumFractionDigits:d}):'—';
const names={ANA:'Anaheim Ducks',ARI:'Arizona Coyotes',ATL:'Atlanta Thrashers',BOS:'Boston Bruins',BUF:'Buffalo Sabres',CAR:'Carolina Hurricanes',CBJ:'Columbus Blue Jackets',CGY:'Calgary Flames',CHI:'Chicago Blackhawks',COL:'Colorado Avalanche',DAL:'Dallas Stars',DET:'Detroit Red Wings',EDM:'Edmonton Oilers',FLA:'Florida Panthers',LAK:'Los Angeles Kings',MIN:'Minnesota Wild',MTL:'Montréal Canadiens',NJD:'New Jersey Devils',NSH:'Nashville Predators',NYI:'New York Islanders',NYR:'New York Rangers',OTT:'Ottawa Senators',PHI:'Philadelphia Flyers',PIT:'Pittsburgh Penguins',SEA:'Seattle Kraken',SJS:'San Jose Sharks',STL:'St. Louis Blues',TBL:'Tampa Bay Lightning',TOR:'Toronto Maple Leafs',UTA:'Utah Mammoth',VAN:'Vancouver Canucks',VGK:'Vegas Golden Knights',WPG:'Winnipeg Jets',WSH:'Washington Capitals'};
const code=t=>({'L.A':'LAK','T.B':'TBL','S.J':'SJS','N.J':'NJD',PHX:'ARI',ARZ:'ARI',UHC:'UTA',LA:'LAK',TB:'TBL',NJ:'NJD',SJ:'SJS'})[t]||t;
const title=(t,y)=>t==='UTA'&&y==='2024'?'Utah Hockey Club':names[t]||t;
const seasonLabel=y=>`${y}–${String(+y+1).slice(-2)}`;
const asset='https://notmyneon.github.io/MagpiePlayer/assets/';
const logo=t=>`<img class="team-logo" src="${asset}nhl/${encodeURIComponent(t==='ATL'?'WPG':t)}.svg" alt="${esc(names[t]||t)} logo">`;
const brand=()=>`<img class="magpie-logo" src="${asset}magpie-hockey.png" alt="Magpie Hockey">`;
let rows=[],results={},years=[],cache=new Map(),sortKey="magpie",sortDir="desc",rankingYears=new Set();
function score(r){const den=r.shotsAgainst/r.minutes*60+r.goalsAgainst+r.minorPenalties;return den>0?(r.blocked+r.hits+r.takeaways)/den*10:0}
function included(r,year,scope=$('scope').value){if(r.year!==year)return false;return scope==='all'||scope==='playoffs'&&r.type===3||scope==='regular'&&r.type===2||scope==='preseason'&&r.type===1}
function outcome(r){
 const official=results[r.gameId];
 if(official){const winner=code(official[0]);return {win:r.team===winner,end:official[1],official:true,goals:r.team===code(official[4])?official[2]:official[3],oppGoals:r.team===code(official[4])?official[3]:official[2]}}
 if(r.goalsFor!==r.goalsAgainst)return {win:r.goalsFor>r.goalsAgainst,end:r.minutes>60.01?'OT':'REG',official:false,goals:r.goalsFor,oppGoals:r.goalsAgainst};
 return null;
}
// Season honours come from playoff games, independently of the selected comparison scope.
// Round zero in 2019–20 was the qualifying round, rather than the Stanley Cup playoffs.
let seasonHonours=new Map();
function buildSeasonHonours(){
 seasonHonours=new Map();const finalWins=new Map(),seen=new Set();
 for(const r of rows){
  if(r.type!==3)continue;
  const round=Number(String(r.gameId).slice(6,8));
  if(round<1||round>4)continue;
  const key=r.year+'|'+r.team;
  if(!seasonHonours.has(key))seasonHonours.set(key,{playoffs:true,cup:false});
  const id=r.gameId+'|'+r.team;
  if(round===4&&!seen.has(id)){seen.add(id);if(outcome(r)?.win)finalWins.set(key,(finalWins.get(key)||0)+1);}
 }
 for(const [key,wins] of finalWins)if(wins===4)seasonHonours.get(key).cup=true;
 // The source export omits the 2011 Final Game 7. NHL official season record:
 // https://records.nhl.com/playoff-summary/stanley-cup-winner?season=20102011
 if(seasonHonours.has('2010|BOS'))seasonHonours.get('2010|BOS').cup=true;
}
function seasonClass(team,year){
 const honour=seasonHonours.get(year+'|'+team);
 return honour?.cup?'season-cup':honour?.playoffs?'season-playoffs':'';
}
function seasonKey(){return '<div class="season-key"><span class="season-playoffs">Playoff team</span><span class="season-cup">Stanley Cup champion</span></div>';}

function magpieMatch(r,mode='all'){
 if(mode==='all')return true;if(!Number.isFinite(r.magpie)||!Number.isFinite(r.opponentMagpie))return false;
 const d=r.magpie-r.opponentMagpie;return mode==='leading'?d>1e-9:mode==='trailing'?d< -1e-9:Math.abs(d)<=1e-9;
}
function summarize(selected,team,year,scope){
 if(!selected.length)return null;
 const a={team,year,scope,gp:0,wins:0,losses:0,otl:0,unknown:0,points:0,magpie:0,against:0,hits:0,blocked:0,takeaways:0,goalsFor:0,goalsAgainst:0,soWins:0,soLosses:0,otWins:0,otLosses:0};
 for(const r of selected){a.gp++;a.magpie+=r.magpie;a.against+=r.opponentMagpie;for(const k of ['hits','blocked','takeaways','goalsFor','goalsAgainst'])a[k]+=r[k];const o=outcome(r);if(o?.end==='OT'){if(o.win)a.otWins++;else a.otLosses++;}if(!o)a.unknown++;else if(o.win){a.wins++;a.points+=2;if(o.end==='SO')a.soWins++}else if(r.type!==3&&o.end!=='REG'){a.otl++;a.points++;if(o.end==='SO')a.soLosses++}else a.losses++;}
 a.magpie/=a.gp;a.against/=a.gp;a.pct=a.unknown?NaN:a.wins/a.gp*100;
 for(const k of ['hits','blocked','takeaways'])a[k+'PerGame']=a[k]/a.gp;return a;
}
function aggregates(year,scope=$('scope').value,mode='all'){
 const key=year+'|'+scope+'|'+mode;if(cache.has(key))return cache.get(key);
 const groups=new Map();for(const r of rows){if(!included(r,year,scope)||!magpieMatch(r,mode))continue;if(!groups.has(r.team))groups.set(r.team,[]);groups.get(r.team).push(r)}
 const out=[...groups].map(([team,rs])=>summarize(rs,team,year,scope));cache.set(key,out);return out;
}
function leagueAggregate(year,scope=$('scope').value,mode='all'){
 return summarize(rows.filter(r=>included(r,year,scope)&&magpieMatch(r,mode)),'NHL',year,scope);
}

function record(a){if(!a)return'—';return `${a.wins}–${a.losses}${a.scope==='playoffs'?'':'–'+a.otl}${a.unknown?' + '+a.unknown+' pending':''}`}

function pts(a){return a.unknown?`${a.points}*`:String(a.points)}
function metric(label,value,note=''){return `<div class="metric"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(note)}</small></div>`}
function cardHeader(label,sub){return `<div class="card-header"><div><span class="eyebrow">${esc(sub)}</span><div class="card-title">${esc(label)}</div></div>${brand()}</div>`}
function options(el,values,preferred,labels=v=>v){const prev=preferred??el.value;el.innerHTML=values.map(v=>`<option value="${esc(v)}">${esc(labels(v))}</option>`).join('');if(values.includes(prev))el.value=prev}
function seasonTeams(y,scope=$('scope').value){return aggregates(y,scope).map(a=>a.team).sort((a,b)=>title(a,y).localeCompare(title(b,y)))}

function populateTeams(){const ts=seasonTeams($('season').value);for(const id of ['team','gameTeam'])options($(id),ts,undefined,t=>title(t,$('season').value));options($('standingsTeam'),['all','NHL',...ts],undefined,t=>t==='all'?'All teams':t==='NHL'?'NHL as a whole':title(t,$('season').value));syncCompare();}

function syncCompare(){for(const suffix of ['A','B']){const y=$('year'+suffix).value;options($('compare'+suffix),seasonTeams(y,$('scope'+suffix).value),undefined,t=>title(t,y))}}

function setView(view){if(!['standings','teams','compare','games','timeline','graphs'].includes(view))view='standings';document.querySelector('.global-controls').hidden=view==='compare'||view==='graphs';document.querySelectorAll('[data-panel]').forEach(s=>s.hidden=s.dataset.panel!==view);document.querySelectorAll('[data-export]').forEach(b=>b.onclick=()=>exportCard(b));document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));history.replaceState(null,'','#'+view);renderVisible(view)}
function renderVisible(view=location.hash.slice(1)||'standings'){if(view==='standings')renderStandings();if(view==='teams')renderTeam();if(view==='compare'){renderCompare();renderSimilar();}if(view==='games')renderGames();if(view==='timeline')renderTimeline();if(view==='graphs')window.MagpieGraphs?.render()}
function sortedStandings(data){
 const ranked=data.slice().sort((a,b)=>b.magpie-a.magpie||a.team.localeCompare(b.team)).map((a,i)=>({...a,rank:i+1}));
 return ranked.sort((a,b)=>{let cmp;if(sortKey==='team')cmp=title(a.team,a.year).localeCompare(title(b.team,b.year));else{const v=a[sortKey],w=b[sortKey];if(!Number.isFinite(v)||!Number.isFinite(w))return Number.isFinite(v)?-1:Number.isFinite(w)?1:0;cmp=v-w}return (sortDir==='asc'?cmp:-cmp)||a.team.localeCompare(b.team)});
}
function renderStandings(){
 const year=$('season').value,mode=$('magpieFilter').value||'all',chosen=$('standingsTeam').value||'all';let all=sortedStandings(aggregates(year,$('scope').value,mode));const league=leagueAggregate(year,$('scope').value,mode);
 if(chosen==='NHL')all=league?[{...league,rank:'—'}]:[];else if(chosen!=='all')all=all.filter(a=>a.team===chosen);
 const row=a=>`<tr ${a.team==='NHL'?'class="league-row"':`data-team="${a.team}" tabindex="0"`}><td>${a.rank}</td><td><span class="team-cell">${a.team==='NHL'?'<strong>NHL</strong>':logo(a.team)}${a.team==='NHL'?'League total':esc(title(a.team,a.year))}</span></td><td>${a.gp}</td><td>${a.wins}</td><td>${a.losses}</td><td>${a.otl}</td><td>${pts(a)}</td><td>${f(a.pct,1)}${Number.isFinite(a.pct)?'%':''}</td><td class="score">${f(a.magpie)}</td><td>${f(a.against)}</td><td>${f(a.hits,0)}</td><td>${f(a.blocked,0)}</td><td>${f(a.takeaways,0)}</td></tr>`;
 $('standingsRows').innerHTML=all.map(row).join('')+(chosen==='all'&&league?row({...league,rank:'—'}):'');
 $('standingsRows').querySelectorAll('[data-team]').forEach(tr=>{const open=()=>{$('team').value=tr.dataset.team;setView('teams')};tr.onclick=open;tr.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}}});
 document.querySelectorAll('[data-sort]').forEach(b=>{b.parentElement.setAttribute('aria-sort',b.dataset.sort===sortKey?(sortDir==='asc'?'ascending':'descending'):'none');b.querySelector('.sort-arrow').textContent=b.dataset.sort===sortKey?(sortDir==='asc'?'↑':'↓'):''});
 const lead=all.slice().sort((a,b)=>b.magpie-a.magpie)[0],low=all.slice().sort((a,b)=>a.against-b.against)[0],count=new Set(rows.filter(r=>included(r,year)&&magpieMatch(r,mode)&&(chosen==='all'||chosen==='NHL'||r.team===chosen)).map(r=>r.gameId)).size;
 $('summary').innerHTML=`<div><span class="eyebrow">${chosen==='NHL'?'LEAGUE MAGPIE FOR':'MAGPIE LEADER'}</span><strong>${lead?f(lead.magpie):'—'}</strong><small>${lead?esc(title(lead.team,lead.year)):'No games'}</small></div><div><span class="eyebrow">${chosen==='NHL'?'LEAGUE MAGPIE AGAINST':'LOWEST AGAINST'}</span><strong>${low?f(low.against):'—'}</strong><small>${low?esc(title(low.team,low.year)):'No games'}</small></div><div><span class="eyebrow">GAMES IN VIEW</span><strong>${f(count,0)}</strong><small>${esc(seasonLabel(year))} · ${$('magpieFilter').selectedOptions[0].text}</small></div>`;
 renderStandingsCard();
}

const standingsCardMetrics={magpie:{label:'Magpie For',decimals:2},against:{label:'Magpie Against',decimals:2},pct:{label:'Win Percentage',decimals:1},points:{label:'Points',decimals:0},wins:{label:'Wins',decimals:0},losses:{label:'Losses',decimals:0},otl:{label:'Overtime Losses',decimals:0},gp:{label:'Games Played',decimals:0},hits:{label:'Hits',decimals:0},blocked:{label:'Blocked Shots',decimals:0},takeaways:{label:'Takeaways',decimals:0},rank:{label:'Magpie League Rank',decimals:0},team:{label:'Team Name',decimals:0}};
function standingsCardRows(year,scope,mode,metric,order,chosen='all'){
 const all=aggregates(year,scope,mode),ranked=all.slice().sort((a,b)=>b.magpie-a.magpie||a.team.localeCompare(b.team)).map((a,i)=>({...a,rank:i+1}));
 let candidates=chosen==='NHL'?[leagueAggregate(year,scope,mode)].filter(Boolean).map(a=>({...a,rank:NaN})):chosen==='all'?ranked:ranked.filter(a=>a.team===chosen);
 candidates=candidates.filter(a=>metric==='team'||chosen==='NHL'&&metric==='rank'||Number.isFinite(a[metric]));
 return candidates.sort((a,b)=>{const cmp=metric==='team'?title(a.team,year).localeCompare(title(b.team,year)):a[metric]-b[metric];const ascending=metric==='rank'||metric==='team'?order==='top':order==='bottom';return (ascending?cmp:-cmp)||(metric==='pct'?b.gp-a.gp:0)||a.team.localeCompare(b.team)}).slice(0,10);
}
function renderStandingsCard(){
 const year=$('season').value,scope=$('scope').value,mode=$('standingsCardFilter').value||'all',chosen=$('standingsTeam').value||'all',metric=$('standingsCardMetric').value||'magpie',order=$('standingsCardOrder').value||'top',config=standingsCardMetrics[metric],data=standingsCardRows(year,scope,mode,metric,order,chosen),isLeague=chosen==='NHL';
 const value=a=>metric==='team'?a.team:metric==='points'?pts(a):f(a[metric],config.decimals)+(metric==='pct'?'%':'');
 const scopeLabel=$('scope').selectedOptions[0].text,modeLabel=$('standingsCardFilter').selectedOptions[0].text,heading=(isLeague?'NHL':order==='top'?'Top 10':'Bottom 10')+' · '+config.label;
 $('standingsCard').innerHTML=cardHeader(heading,seasonLabel(year)+' · '+scopeLabel)+`<div class="standings-card-filter">${esc(modeLabel)}${chosen!=='all'?' · '+esc(chosen==='NHL'?'NHL as a whole':title(chosen,year)):''}</div><div class="standings-card-table"><div class="standings-card-row standings-card-head"><span>#</span><span>TEAM</span><span>GP</span><span>RECORD</span><span>${esc(metric==='pct'?'WIN %':config.label)}</span></div>${data.map((a,i)=>`<div class="standings-card-row"><span class="standings-card-place">${isLeague?'—':i+1}</span><span class="standings-card-team">${a.team==='NHL'?'<span class="standings-nhl-mark">NHL</span>':logo(a.team)}<strong>${esc(a.team==='NHL'?'NHL League Total':title(a.team,a.year))}</strong></span><span>${a.gp}</span><span>${record(a)}</span><strong class="standings-card-value">${esc(value(a))}</strong></div>`).join('')}${!data.length?'<p class="empty">No teams match these filters.</p>':''}</div><div class="standings-card-foot">${isLeague?'Pooled NHL team-game totals':metric==='pct'?(order==='top'?'Best win percentage first':'Worst win percentage first'):metric==='team'?(order==='top'?'A–Z':'Z–A'):metric==='rank'?(order==='top'?'Lowest rank numbers first':'Highest rank numbers first'):(order==='top'?'Highest values first':'Lowest values first')}${!isLeague?' · '+data.length+' teams':''}</div>`;
}

function leagueRankNote(target,league,value,lower=false,recordMetric=false){
 const eligible=league.filter(x=>Number.isFinite(value(x))),v=target?value(target):NaN;
 if(!Number.isFinite(v))return 'League rank —';
 const rank=1+eligible.filter(x=>lower?value(x)<v-1e-9:value(x)>v+1e-9).length;
 return `League rank ${rank}/${eligible.length}${recordMetric?' · '+f(v,1)+'% wins':''}`;
}
function renderTeam(){const year=$('season').value,scope=$('scope').value,league=aggregates(year),a=league.find(a=>a.team===$('team').value);if(!a){$('teamCard').innerHTML='<p class="empty">No games in this view.</p>';$('teamGames').innerHTML='';return}
 const leading=aggregates(year,scope,'leading'),trailing=aggregates(year,scope,'trailing'),led=leading.find(x=>x.team===a.team),trailed=trailing.find(x=>x.team===a.team),playoffs=scope==='playoffs';
 const specialWins=x=>playoffs?x.otWins:x.soWins,specialLosses=x=>playoffs?x.otLosses:x.soLosses,specialPct=x=>specialWins(x)+specialLosses(x)?specialWins(x)/(specialWins(x)+specialLosses(x))*100:NaN;
 const note=(target,group,value,lower=false,isRecord=false)=>leagueRankNote(target,group,value,lower,isRecord);
 $('teamCard').innerHTML=`<div class="profile-heading"><div class="profile">${logo(a.team)}<div><h2>${esc(title(a.team,a.year))}</h2><span class="eyebrow">${seasonLabel(a.year)} · ${$('scope').selectedOptions[0].text}</span><p class="record" style="margin-top:12px">${record(a)} <small>${pts(a)} points · ${f(a.pct,1)}% wins</small></p></div></div>${brand()}</div><div class="metrics">${metric('Magpie For',f(a.magpie),note(a,league,x=>x.magpie))}${metric('Magpie Against',f(a.against),note(a,league,x=>x.against,true))}${metric('Magpie Differential',f(a.magpie-a.against),note(a,league,x=>x.magpie-x.against))}${metric('Record while leading',record(led),note(led,leading,x=>x.pct,false,true))}${metric('Record while trailing',record(trailed),note(trailed,trailing,x=>x.pct,false,true))}${metric(playoffs?'OT Record':'Shootout Record',specialWins(a)+'–'+specialLosses(a),note(a,league,specialPct,false,true))}${metric('Hits',f(a.hits,0),note(a,league,x=>x.hits))}${metric('Blocked shots',f(a.blocked,0),note(a,league,x=>x.blocked))}${metric('Takeaways',f(a.takeaways,0),note(a,league,x=>x.takeaways))}</div>${a.unknown?'<p class="note">* '+a.unknown+' game outcomes await official lookup.</p>':''}`;
 $('teamCard').querySelectorAll('.metric').forEach((m,i)=>{if(i>=3&&i<=5)m.classList.add('record-metric')});
 const log=rows.filter(r=>r.team===a.team&&included(r,a.year)).sort((a,b)=>b.date.localeCompare(a.date));$('teamGames').innerHTML=gameTable(log);
}

function gameTable(log){return `<table><thead><tr><th>Date</th><th>Opponent</th><th>Score</th><th>Result</th><th>Magpie For</th><th>Magpie Against</th></tr></thead><tbody>${log.map(r=>{const o=outcome(r);return `<tr><td>${r.date}</td><td><span class="team-cell">${logo(r.opponent)}${esc(title(r.opponent,r.year))}</span></td><td>${o?o.goals+'–'+o.oppGoals:r.goalsFor+'–'+r.goalsAgainst}</td><td>${o?(o.win?'W':r.type!==3&&o.end!=='REG'?'OTL':'L')+(o.end!=='REG'?' · '+o.end:''):'Awaiting lookup'}</td><td class="score">${f(r.magpie)}</td><td>${f(r.opponentMagpie)}</td></tr>`}).join('')}</tbody></table>`}
function syncSimilarTeam(){const year=$('similarYear').value,scope=$('similarScope').value;options($('similarTeam'),seasonTeams(year,scope),undefined,t=>title(t,year));}
let teamSimilarityStats=new Map();
async function loadTeamSimilarityStats(){try{const response=await fetch('team-similarity-stats.csv',{cache:'no-store'});if(!response.ok)return;const lines=(await response.text()).trim().split(/\r?\n/),headers=lines.shift().split(',');teamSimilarityStats=new Map(lines.filter(Boolean).map(line=>{const cells=line.split(','),row=Object.fromEntries(headers.map((k,i)=>[k,['team','year','scope'].includes(k)?cells[i]:cells[i]===''?NaN:Number(cells[i])]));return [row.year+'|'+row.scope+'|'+row.team,row]}));}catch(e){console.warn('Team similarity supplement unavailable',e);}}
function comparableProfile(a){if(!a)return null;const leading=aggregates(a.year,a.scope,'leading').find(x=>x.team===a.team),trailing=aggregates(a.year,a.scope,'trailing').find(x=>x.team===a.team),extra=teamSimilarityStats.get(a.year+'|'+a.scope+'|'+a.team),valid=extra&&extra.gp===a.gp;return {...(valid?extra:{}),...a,leadingPct:leading?.pct??NaN,trailingPct:trailing?.pct??NaN,pointsPct:a.gp&&!a.unknown?a.points/(2*a.gp)*100:NaN,profileAvailable:!!valid};}
function teamSimilarityDimensions(includeRecords=true,includeProfile=true,focus=60){
 const secondaryWeight=(includeRecords?6:0)+(includeProfile?34:0),effective=secondaryWeight?focus:100,other=secondaryWeight?(100-effective)/secondaryWeight:0;
 const dims=[{key:'magpie',weight:effective/2},{key:'against',weight:effective/2}];
 if(includeRecords)dims.push({key:'pointsPct',weight:6*other});
 if(includeProfile)for(const [key,weight] of [['hits60',4],['blocked60',4],['takeaways60',4],['xgf60',8],['xga60',8],['pdo5v5',6]])dims.push({key,weight:weight*other});
 return dims.filter(d=>d.weight>0);
}
function findComparableTeams(reference,candidates,includeRecords=true,includeProfile=true,focus=60){
 const dims=teamSimilarityDimensions(includeRecords,includeProfile,focus),population=[reference,...candidates];for(const d of dims){const values=population.map(a=>a[d.key]).filter(Number.isFinite),mean=values.reduce((n,v)=>n+v,0)/(values.length||1);d.scale=Math.sqrt(values.reduce((n,v)=>n+(v-mean)**2,0)/(values.length||1))||1;}
 return candidates.filter(a=>!(a.team===reference.team&&a.year===reference.year&&a.scope===reference.scope)).map(a=>{let sum=0,weight=0;for(const d of dims){if(!Number.isFinite(a[d.key])||!Number.isFinite(reference[d.key]))continue;sum+=d.weight*((a[d.key]-reference[d.key])/d.scale)**2;weight+=d.weight;}const distance=weight?Math.sqrt(sum/weight):Infinity;return {...a,distance,similarityIndex:100*Math.exp(-distance*distance/2)};}).filter(a=>Number.isFinite(a.distance)).sort((a,b)=>a.distance-b.distance||b.gp-a.gp||a.year.localeCompare(b.year)||a.team.localeCompare(b.team)||a.scope.localeCompare(b.scope));
}
function renderSimilar(){
 const year=$('similarYear').value,scope=$('similarScope').value,team=$('similarTeam').value,reference=comparableProfile(aggregates(year,scope).find(a=>a.team===team));
 const records=$('similarRecords').checked,profile=$('similarStats').checked,focus=records||profile?Math.max(50,Math.min(100,Number($('similarFocus').value)||60)):100;$('similarFocus').disabled=!records&&!profile;$('similarFocusValue').textContent=focus+'%';
 $('similarMethod').textContent=`${focus}% Magpie For/Against · ${100-focus}% selected profile stats. Hits, blocks, takeaways, xGF and xGA use all-situations per-60 rates. PDO uses only 5-on-5 shooting % + save %. Pts% is points earned / points available. Match scores are similarity indexes, not probabilities.`;
 if(!reference){$('similarCard').innerHTML='<p class="empty">Choose a team with games in this season and competition.</p>';return}
 const min=Math.max(1,Math.min(200,Math.floor(+$('similarMinGames').value)||1)),scopes=$('similarPool').value==='both'?['regular','playoffs']:[scope];
 const candidates=years.flatMap(y=>scopes.flatMap(sc=>aggregates(y,sc))).filter(a=>a.gp>=min).map(comparableProfile),matches=findComparableTeams(reference,candidates,records,profile,focus).slice(0,+$('similarCount').value||10),scopeLabel=sc=>sc==='playoffs'?'Playoffs':'Regular season';
 const stats=a=>`<div class="team-sim-stats">${[['Magpie For',a.magpie],['Magpie Against',a.against],['Hits / 60',a.hits60],['Blocks / 60',a.blocked60],['Takeaways / 60',a.takeaways60]].map(([label,value])=>`<div><span>${label}</span><strong>${f(value)}</strong></div>`).join('')}</div>`;
 const matchRow=(a,i)=>`<tr><td class="social-rank">${i+1}</td><td><div class="social-team">${logo(a.team)}<div><strong class="${seasonClass(a.team,a.year)}">${esc(title(a.team,a.year))}</strong><small>${seasonLabel(a.year)} · ${a.scope==='playoffs'?'PO':'RS'} · ${record(a)}</small><small>${f(a.pointsPct,1)} Pts%</small></div></div></td><td class="social-match">${f(a.similarityIndex,1)}</td><td class="social-magpie">${f(a.magpie)}</td><td class="social-magpie">${f(a.against)}</td><td>${f(a.hits60)}</td><td>${f(a.blocked60)}</td><td>${f(a.takeaways60)}</td></tr>`;
 const column=(rs,offset)=>`<div class="team-sim-column-scroll"><table class="team-comparables-table team-sim-compact-table social-table" aria-label="Comparable teams ${offset+1} to ${offset+rs.length}"><colgroup><col style="width:22px"><col><col span="6" style="width:51px"></colgroup><thead><tr><th>#</th><th>Team / season / record</th><th>Match</th><th>Magpie<small>For</small></th><th>Magpie<small>Against</small></th><th>Hits<small>/ 60</small></th><th>Blocks<small>/ 60</small></th><th>TA<small>/ 60</small></th></tr></thead><tbody>${rs.map((r,i)=>matchRow(r,offset+i)).join('')}</tbody></table></div>`;
 const mid=Math.ceil(matches.length/2);
 $('similarCard').innerHTML=`<div class="card-header team-sim-header"><div><span class="eyebrow">${seasonLabel(year)} · ${scopeLabel(scope)}</span><div class="card-title">Team Comparables</div></div>${brand()}</div><div class="social-reference"><div class="team-sim-feature">${logo(team)}<div><h3 class="${seasonClass(team,year)}">${esc(title(team,year))}</h3><span>${seasonLabel(year)} · ${scopeLabel(scope)} · ${reference.gp} GP</span><p class="team-sim-record">${record(reference)} · ${f(reference.pointsPct,1)} Pts%</p></div></div>${stats(reference)}</div><div class="team-sim-compact-columns">${matches.length?column(matches.slice(0,mid),0)+(matches.length>mid?column(matches.slice(mid),mid):''):'<p class="empty">No matches meet the minimum-games filter.</p>'}</div>${seasonKey()}`;
}

function renderCompare(){
 const a=aggregates($('yearA').value,$('scopeA').value).find(a=>a.team===$('compareA').value),b=aggregates($('yearB').value,$('scopeB').value).find(a=>a.team===$('compareB').value);if(!a||!b){$('compareCard').innerHTML='<p class="empty">Choose teams with games in each selected season and competition.</p>';return}
 const side=(a,suffix)=>`<div class="compare-team">${logo(a.team)}<h3 class="${seasonClass(a.team,a.year)}">${esc(title(a.team,a.year))}</h3><span class="eyebrow">${seasonLabel(a.year)} · ${$('scope'+suffix).selectedOptions[0].text}</span><p class="record" style="margin-top:12px">${record(a)}</p></div>`;
 const metrics=[['Magpie For','magpie',2,false],['Magpie Against','against',2,true],['Hits / game','hitsPerGame',2,false],['Blocks / game','blockedPerGame',2,false],['Takeaways / game','takeawaysPerGame',2,false]];
 $('compareCard').innerHTML=cardHeader('Team Comparison','')+`<div class="compare-grid">${side(a,'A')}${side(b,'B')}</div>`+metrics.map(([label,k,d,lower])=>{const v=a[k],w=b[k],known=Number.isFinite(v)&&Number.isFinite(w)&&!(k==='points'&&(a.unknown||b.unknown));return `<div class="comparison-row"><span class="${known&&(lower?v<w:v>w)?'gold':''}">${k==='points'?pts(a):f(v,d)}</span><span>${label}</span><span class="${known&&(lower?w<v:w>v)?'gold':''}">${k==='points'?pts(b):f(w,d)}</span></div>`}).join('')+['leading','trailing'].map(mode=>{const x=aggregates(a.year,a.scope,mode).find(t=>t.team===a.team),y=aggregates(b.year,b.scope,mode).find(t=>t.team===b.team),known=x&&y&&Number.isFinite(x.pct)&&Number.isFinite(y.pct);return `<div class="comparison-row"><span class="${known&&x.pct>y.pct?'gold':''}">${record(x)}</span><span>Record while ${mode}</span><span class="${known&&y.pct>x.pct?'gold':''}">${record(y)}</span></div>`}).join('')+seasonKey();
}

function renderGames(){
 const log=rows.filter(r=>r.team===$('gameTeam').value&&included(r,$('season').value)).sort((a,b)=>String(b.date??'').localeCompare(String(a.date??'')));
 options($('game'),log.map(r=>r.id),undefined,id=>{const r=log.find(r=>r.id===id);return String(r?.date??'Unknown date')+' · '+title(r.team,r.year)+' vs '+title(r.opponent,r.year)});
 try{renderGameCard()}catch(e){console.error('Game recap failed',e);$('gameCard').textContent='Game recap could not be displayed: '+e.message}
 try{renderCombined()}catch(e){console.error('Combined games failed',e);$('combinedCard').textContent='Combined games could not be displayed: '+e.message}
}
function rankingScope(){return $('rankingScope').value==='both'?'both':$('rankingScope').value||'regular'}
function rankingIncluded(r){const scope=rankingScope();return scope==='both'?(r.type===2||r.type===3):included(r,r.year,scope)}
function populateRankingTeams(){const teams=[...new Set(rows.filter(r=>rankingYears.has(r.year)&&rankingIncluded(r)).map(r=>r.team))].sort((a,b)=>title(a).localeCompare(title(b)));options($('rankingTeamA'),['',...teams],undefined,t=>t?title(t):'All teams');const a=$('rankingTeamA').value;options($('rankingTeamB'),['',...teams.filter(t=>t!==a)],undefined,t=>t?title(t):'All opponents');$('rankingTeamB').disabled=!a;if(!a)$('rankingTeamB').value='';}
function renderRankingYears(){$('allRankingYears').textContent=rankingYears.size===years.length?'Clear seasons':'All seasons';const container=$('rankingYears');container.innerHTML=years.map(y=>`<button type="button" data-ranking-year="${y}" aria-pressed="${rankingYears.has(y)}">${seasonLabel(y)}</button>`).join('');container.querySelectorAll('[data-ranking-year]').forEach(b=>b.onclick=()=>{const y=b.dataset.rankingYear;if(rankingYears.has(y))rankingYears.delete(y);else rankingYears.add(y);renderRankingYears();populateRankingTeams();renderCombined()});}
function combinedGames(selectedYears=rankingYears,ta=$('rankingTeamA').value,tb=$('rankingTeamB').value,order=$('rankingOrder').value){const seen=new Set(),games=[];for(const r of rows){if(!selectedYears.has(r.year)||!rankingIncluded(r)||ta&&r.team!==ta&&r.opponent!==ta||tb&&r.team!==tb&&r.opponent!==tb||!Number.isFinite(r.opponentMagpie)||seen.has(r.gameId))continue;seen.add(r.gameId);games.push(r)}return games.sort((a,b)=>(order==='lowest'?1:-1)*((a.magpie+a.opponentMagpie)-(b.magpie+b.opponentMagpie))||a.date.localeCompare(b.date)||a.gameId.localeCompare(b.gameId));}
function rankedTeam(r,team){const o=outcome(r),winner=o?(o.win?r.team:r.opponent):null;return `<span class="ranked-team ${team===winner?'game-winner':''}">${logo(team)}<span>${esc(title(team,r.year))}</span>${team===winner?'<span class="winner-badge">W</span>':''}</span>`;}
function renderCombined(){const games=combinedGames(),count=+$('rankingCount').value||10,ta=$('rankingTeamA').value,tb=$('rankingTeamB').value,scope=$('rankingScope').selectedOptions[0].text;const label=$('rankingOrder').value==='lowest'?'Lowest':'Highest',selected=[...rankingYears].sort((a,b)=>+a-+b).map(seasonLabel).join(', '),matchup=ta?title(ta)+(tb?' vs '+title(tb):' · All opponents'):'All NHL teams';
 $('combinedCard').innerHTML=cardHeader(label+' Combined Magpie Games',scope)+`<p class="ranking-subtitle">${esc(matchup)}</p><p class="note">${esc(selected||'Select at least one season')}</p>`+(games.length?games.slice(0,count).map((r,i)=>`<div class="ranked-game"><strong>${i+1}</strong><div><span class="team-cell">${rankedTeam(r,r.team)}<span class="matchup-vs">vs</span>${rankedTeam(r,r.opponent)}</span><span class="game-date">${r.date} · ${r.team} ${f(r.magpie)} / ${r.opponent} ${f(r.opponentMagpie)}</span></div><strong class="combined-value">${f(r.magpie+r.opponentMagpie)}</strong></div>`).join(''):'<p class="empty">No games match these filters.</p>');
}

function renderGameCard(){const r=rows.find(r=>r.id===$('game').value);if(!r){$('gameCard').innerHTML='<p class="empty">No games in this view.</p>';return}const o=outcome(r),opponent=rows.find(x=>x.gameId===r.gameId&&x.team===r.opponent);const sideStats=x=>`<div class="game-stat-side"><span class="eyebrow">MAGPIE SCORE</span><div class="game-magpie">${x?f(x.magpie):'—'}</div><div class="game-components">${['blocked','hits','takeaways'].map((k,i)=>`<div><strong>${x?f(x[k],0):'—'}</strong><span>${['Blocks','Hits','Takeaways'][i]}</span></div>`).join('')}</div></div>`;
 $('gameCard').innerHTML=cardHeader('Game Recap',r.date+' · '+seasonLabel(r.year))+`<div class="versus"><div>${logo(r.team)}<h3>${esc(title(r.team,r.year))}</h3><div class="final-score">${o?o.goals:r.goalsFor}</div></div><div><span class="result-badge">${o?o.end:'PENDING'}</span><p class="note">FINAL${o?'':' RESULT LOOKUP'}</p></div><div>${logo(r.opponent)}<h3>${esc(title(r.opponent,r.year))}</h3><div class="final-score">${o?o.oppGoals:r.goalsAgainst}</div></div></div><div class="game-stat-grid">${sideStats(r)}${sideStats(opponent)}</div>${!o?'<p class="note">Shootout winner awaits the official NHL lookup.</p>':''}`;
}

function timelineLeague(year){const a=leagueAggregate(year),teams=aggregates(year);if(!a)return null;return {...a,points:a.points/teams.length};}
function renderTimeline(){const metric=$('metric').value,a=$('timelineA').value,b=$('timelineB').value,series=t=>years.slice().reverse().map(y=>({year:y,a:t==='NHL'?timelineLeague(y):aggregates(y).find(r=>r.team===t)})).filter(p=>p.a&&Number.isFinite(p.a[metric])&&!(metric==='points'&&p.a.unknown));const sa=series(a),sb=b?series(b):[],all=[...sa,...sb];if(!all.length){$('timelineCard').innerHTML='<p class="empty">No completed data for this metric.</p>';return}
 const w=1000,h=360,left=65,right=30,top=25,bottom=50,minY=Math.min(...all.map(p=>p.a[metric])),maxY=Math.max(...all.map(p=>p.a[metric])),lo=Math.max(0,minY-(maxY-minY)*.15),hi=maxY+(maxY-minY)*.15||1,chron=[...new Set(all.map(p=>p.year))].sort((a,b)=>+a-+b),x=y=>left+chron.indexOf(y)/(chron.length-1||1)*(w-left-right),y=v=>top+(hi-v)/(hi-lo||1)*(h-top-bottom);
 let svg='';for(let i=0;i<5;i++){const v=lo+(hi-lo)*i/4;svg+=`<line x1="${left}" y1="${y(v)}" x2="${w-right}" y2="${y(v)}" stroke="#2e4448"/><text x="${left-12}" y="${y(v)+4}" text-anchor="end">${f(v,metric==='points'?0:1)}</text>`}chron.forEach((yr,i)=>{if(i%2===0||i===chron.length-1)svg+=`<text x="${x(yr)}" y="${h-15}" text-anchor="middle">${seasonLabel(yr)}</text>`});
 for(const [s,color] of [[sa,'#57e2c2'],[sb,'#ffd16c']]){let prev=null;for(const p of s){if(prev)svg+=`<line x1="${x(prev.year)}" y1="${y(prev.a[metric])}" x2="${x(p.year)}" y2="${y(p.a[metric])}" stroke="${color}" stroke-width="3" ${+p.year===+prev.year+1?'':'stroke-dasharray="7 6"'}/>`;svg+=`<circle cx="${x(p.year)}" cy="${y(p.a[metric])}" r="5" fill="${color}"><title>${esc(title(p.a.team,p.year))} · ${seasonLabel(p.year)}: ${f(p.a[metric])}</title></circle>`;prev=p}}
 $('timelineCard').innerHTML=cardHeader($('metric').selectedOptions[0].text+' · Season Timeline',$('scope').selectedOptions[0].text)+`<div class="legend"><div class="legend-item">${logo(a)}<span>${esc(title(a,$('season').value))}</span></div>${b?`<div class="legend-item compare-legend">${b==='NHL'?'<span class="league-mark">NHL</span>':logo(b)}<span>${b==='NHL'?'League average':esc(title(b,$('season').value))}</span></div>`:''}</div><div class="chart-wrap"><svg class="chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc($('metric').selectedOptions[0].text)} by season">${svg}</svg></div>`;
}
function waitForPngAsset(promise,ms=2000){
 return new Promise(resolve=>{const timer=setTimeout(()=>resolve(undefined),ms);Promise.resolve(promise).then(value=>{clearTimeout(timer);resolve(value)},()=>{clearTimeout(timer);resolve(undefined)});});
}
const pngPlaceholder='data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=';
async function preparePngAssets(copy){
 await Promise.all([waitForPngAsset(document.fonts.ready),...Array.from(copy.querySelectorAll('img'),async img=>{
   if(!img.getAttribute('src'))return;
   img.loading='eager';
   const ready=await waitForPngAsset(img.decode().then(()=>true));
   if(!ready){img.removeAttribute('srcset');img.src=pngPlaceholder;}
 })]);
 const fontEmbedCSS=await waitForPngAsset(window.htmlToImage.getFontEmbedCSS(copy),2500);
 return {fontEmbedCSS,skipFonts:!fontEmbedCSS,imagePlaceholder:pngPlaceholder};
}
function offerPng(status,blob,filename){
 const url=URL.createObjectURL(blob);
 const link=document.createElement('a');
 link.href=url;link.download=filename;link.textContent='Save PNG';link.style.color='inherit';link.style.textDecoration='underline';
 status.replaceChildren(document.createTextNode('PNG ready. '),link);
 status.dataset.pngUrl=url;
 link.click();
}
function clearPngLink(status){
 if(status.dataset.pngUrl){URL.revokeObjectURL(status.dataset.pngUrl);delete status.dataset.pngUrl;}
 status.replaceChildren();
}
async function exportCard(button){
 const card=$(button.dataset.export),status=button.parentElement.querySelector('.export-status');if(!card||button.disabled)return;clearPngLink(status);button.disabled=true;status.textContent='Creating image…';
 const exportWidth=button.dataset.export==='similarCard'?1280:1000;const stage=document.createElement('div');stage.style.cssText=`position:fixed;left:-20000px;top:0;width:${exportWidth}px`;
 try{if(!window.htmlToImage)throw Error('Image renderer unavailable');const copy=card.cloneNode(true);copy.style.width=exportWidth+'px';copy.style.maxWidth='none';stage.append(copy);document.body.append(stage);const assets=await preparePngAssets(copy);const height=Math.ceil(copy.getBoundingClientRect().height);const canvas=await window.htmlToImage.toCanvas(copy,{width:exportWidth,height,pixelRatio:1.5,backgroundColor:'#101c20',...assets});const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('Image encoding failed');const filename=button.dataset.export==='standingsCard'?['magpie-standings',$('season').value,$('scope').value,$('standingsCardFilter').value,$('standingsCardOrder').value,$('standingsCardMetric').value].join('-')+'.png':'magpie-'+button.dataset.export+'-'+$('season').value+'.png';offerPng(status,blob,filename);}catch(e){status.textContent='Could not create the image. '+e.message}finally{stage.remove();button.disabled=false}
}
async function init(){try{const [d,m]=await Promise.all(['data.json','game-meta.json'].map(async p=>{const res=await fetch(p,{cache:'no-store'});if(!res.ok)throw Error(p+' '+res.status);return res.json()}));try{const res=await fetch('results.json',{cache:'no-store'});if(res.ok)results=await res.json()}catch(_){results={}}
 rows=d.map(r=>{const meta=m[r.id];if(!meta)throw Error('Missing metadata for '+r.id);const team=code(r.id.split('-')[0]),official=results[meta[0]],opponent=official?(code(official[4])===team?code(official[5]):code(official[4])):code(r.opponent);return {...r,team,opponent,gameId:meta[0],goalsFor:meta[1],type:+meta[0].slice(4,6),magpie:score(r)}});const paired=new Map(rows.map(r=>[r.gameId+'|'+r.team,r]));for(const r of rows)r.opponentMagpie=paired.get(r.gameId+'|'+r.opponent)?.magpie??NaN;
 await loadTeamSimilarityStats();
 buildSeasonHonours();
 years=[...new Set(rows.map(r=>r.year))].sort((a,b)=>+b-+a);const defaultYear=years[0];for(const id of ['season','yearA','yearB','similarYear'])options($(id),years,defaultYear,seasonLabel);if(rows.some(r=>r.type===1))$('scope').insertAdjacentHTML('beforeend','<option value="preseason">Preseason</option>');populateTeams();syncSimilarTeam();rankingYears=new Set([defaultYear]);renderRankingYears();populateRankingTeams();const allTeams=[...new Set(rows.map(r=>r.team))].sort((a,b)=>title(a).localeCompare(title(b)));options($('timelineA'),allTeams,'CGY',t=>title(t));options($('timelineB'),['','NHL',...allTeams],'NHL',t=>t==='NHL'?'League average':t?title(t):'No comparison');$('compareB').selectedIndex=Math.min(1,$('compareB').options.length-1);
 document.querySelectorAll('[data-export]').forEach(b=>b.onclick=()=>exportCard(b));document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));$('season').onchange=()=>{populateTeams();renderVisible()};$('scope').onchange=()=>{populateTeams();populateRankingTeams();renderVisible()};for(const id of ['standingsTeam','magpieFilter'])$(id).onchange=renderStandings;for(const id of ['standingsCardMetric','standingsCardOrder','standingsCardFilter'])$(id).onchange=renderStandingsCard;document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{const k=b.dataset.sort;if(sortKey===k)sortDir=sortDir==='asc'?'desc':'asc';else{sortKey=k;sortDir=['team','rank','against','losses','otl'].includes(k)?'asc':'desc'}renderStandings()});$('team').onchange=renderTeam;for(const id of ['yearA','yearB','scopeA','scopeB'])$(id).onchange=()=>{syncCompare();renderCompare()};for(const id of ['compareA','compareB'])$(id).onchange=renderCompare;$('similarYear').onchange=()=>{syncSimilarTeam();renderSimilar()};$('similarScope').onchange=()=>{$('similarMinGames').value=$('similarScope').value==='playoffs'?'4':'20';syncSimilarTeam();renderSimilar()};for(const id of ['similarTeam','similarPool','similarCount','similarRecords','similarStats'])$(id).onchange=renderSimilar;$('similarFocus').oninput=renderSimilar;$('similarMinGames').oninput=renderSimilar;$('gameTeam').onchange=renderGames;$('game').onchange=renderGameCard;$('rankingScope').onchange=()=>{populateRankingTeams();renderCombined()};$('rankingTeamA').onchange=()=>{populateRankingTeams();renderCombined()};for(const id of ['rankingTeamB','rankingOrder','rankingCount'])$(id).onchange=renderCombined;$('allRankingYears').onclick=()=>{rankingYears=new Set(rankingYears.size===years.length?[]:years);renderRankingYears();populateRankingTeams();renderCombined()};for(const id of ['timelineA','timelineB','metric'])$(id).onchange=renderTimeline;window.onhashchange=()=>setView(location.hash.slice(1));const pending=rows.filter(r=>!outcome(r)).length;$('status').textContent=`${rows.length.toLocaleString()} team-game records · ${Object.keys(results).length.toLocaleString()} official results matched${pending?' · '+pending.toLocaleString()+' team outcomes awaiting lookup':''}`;setView(location.hash.slice(1));
 }catch(e){console.error(e);$('status').textContent='Could not load team data. Refresh to retry. '+e.message}}
init();






