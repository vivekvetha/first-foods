// Run: node tests/rules.test.js   Checks the page's own suggestion rules against 80,000 random logs.
const fs=require('fs');const h=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
let c=h.match(/<script>\n\{([\s\S]*)\n\}\n<\/script>/)[1].split('/* ---------- views')[0];
const {FOODS,build,derive,suggest,keyOf,plus,gap,CATS,ALLERGENS,watch}=new Function('window','location',c+';return {FOODS,build,derive,suggest,keyOf,plus,gap,CATS,ALLERGENS,watch}')({},{hostname:''});
let bad=[];const ck=(o,m)=>{if(!o)bad.push(m)};
const ids=new Set();
for(const f of FOODS){ck(!ids.has(f.id),'dup '+f.id);ids.add(f.id);ck(CATS[f.cat],'cat '+f.id);ck(!f.allergen||ALLERGENS[f.allergen],'all '+f.id);ck(['','plant','animal'].includes(f.iron),'iron '+f.id);ck(f.prep.every(p=>p&&p.length>5),'prep '+f.id);ck(f.min>=6,'min '+f.id);ck(!f.risk||/^(High|Some): /.test(f.risk),'risk '+f.id);ck(f.tip!==undefined,'fields '+f.id);ck(!/honey/i.test(f.name),'honey')}
const R=n=>Math.floor(Math.random()*n);const N={withNew:0,noNew:0};let n=0,sizes={},newA=0;
for(let i=0;i<20000;i++){const D='2027-03-01',birth=plus(D,-(100+R(500)));const rows={'profile/main':{birth}};
 for(let k=R(25);k--;){const d=plus(D,-R(40));rows['meals/m'+k]={foods:[...new Set([FOODS[R(FOODS.length)].id,FOODS[R(FOODS.length)].id])],date:R(6)?d:'',created:new Date(d+'T12:00:00').getTime(),reaction:R(25)?'none':R(3)?'mild':'severe',reactAt:5}}
 if(!R(3)){const f=FOODS[R(FOODS.length)];rows['hidden/'+f.id]={on:1}} if(!R(3)){const f=FOODS[R(FOODS.length)];rows['cleared/'+keyOf(f)]={at:9}}
 const S=build(rows);for(let t=0;t<4;t++){const s=suggest(S,D,t),X=derive(S,D);n++;sizes[s.list.length]=(sizes[s.list.length]||0)+1;
 const na=s.list.filter(x=>x.f.allergen&&!X.group[x.f.allergen]);newA+=na.length;ck(na.length<=1,'two new allergens');
 if(na.length){ck(!X.serious,'after serious')}
 for(const x of s.list){ck(!S.hidden[x.f.id],'hidden');ck(x.isNew===!X.food[x.f.id],'isNew');
  for(const m of S.meals)if(m.reaction!=='none')for(const id of m.foods)ck(keyOf(S.food[id])!==keyOf(x.f)||S.cleared[keyOf(x.f)],'paused food suggested');
  if(x.isNew)for(const [id,q] of Object.entries(X.food))ck(gap(q.first,D)>=(S.food[id].allergen?3:2),'new food too soon');ck(X.food[x.f.id]?.seen!==D,'already eaten');if(s.A.days<180&&x.isNew)ck(x.f.first&&!x.f.allergen,'early new');if(s.A.days>=180)ck(s.A.months>=x.f.min||(s.A.months===5&&x.f.min===6),'min age '+x.f.id+s.A.months)}
 if(s.A.days>=180&&!S.meals.some(m=>m.reaction!=='none'))ck(s.list.length>=(X.hold?0:1),'empty');ck(s.list.filter(x=>x.isNew).length<=1,'two new');N[s.list.some(x=>x.isNew)?'withNew':'noNew']++;ck(new Set(s.list.map(x=>x.f.id)).size===s.list.length,'dupe')}}
console.log(N,FOODS.length,'foods',n,'runs',JSON.stringify(sizes),'newAllergens',newA,'failures',bad.length,[...new Set(bad)].slice(0,10));

// Day by day for an invented baby: log every idea each day and print the plan
const rows={'profile/main':{birth:'2025-03-10'}};const add=(f,d,u)=>rows['meals/'+f+d]={foods:[f],date:u?'':d,created:new Date(d+'T12:00:00').getTime(),reaction:'none'};
['rice','carrot'].forEach(f=>add(f,'2025-09-05',1));add('banana','2025-09-05');
for(let D='2025-09-06';D<'2025-09-27';D=plus(D,1)){const s=suggest(build(rows),D);console.log(D,s.X.hold?'hold '+s.X.hold:'OPEN',s.list.map(x=>x.f.name+' ['+x.why+']').join(' | '));s.list.forEach(x=>add(x.f.id,D))}if(bad.length)process.exitCode=1;
