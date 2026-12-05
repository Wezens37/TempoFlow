export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
export function features(i,phase,a,b){const m=(a+b)/2;return[i,Number(phase==='PM'),Math.log1p(m),(b-a)/Math.max(1,m)]}
function treeValue(t,x){let i=0;while(t.left[i]!==-1)i=x[t.feature[i]]<=t.threshold[i]?t.left[i]:t.right[i];return t.value[i]}
export function predict(model,i,phase,a,b){if(![i,a,b].every(Number.isFinite)||i<2||i>7||a<0||b<0)throw Error('Model supports bins 2–7 and nonnegative calibration counts.');const x=features(i,phase,a,b),m=(a+b)/2;let y;if(model.type==='linear')y=model.intercept+x.reduce((s,v,i)=>s+v*model.coef[i],0);else if(model.type==='forest')y=avg(model.trees.map(t=>treeValue(t,x)));else y=model.base+model.rate*model.trees.reduce((s,t)=>s+treeValue(t,x),0);return Math.max(0,m*y)}
export function makeProfile(series,model,source='model',factor=1){return series.counts.map((n,i)=>({minute:series.start+15*i,actual:n,value:(source==='model'&&i>=2&&i<=7?predict(model,i,series.phase,...series.counts.slice(0,2)):n)*factor,kind:source==='observed'?'observed':i<2?'calibration':i<=7?'model':'observed only'}))}
// Travel time is an explicit user scenario, not a learned count-to-speed relation.
export function plan(profile,{earliest,preferred,deadline,base,buffer,peakExtra,scenarioFactor=1}){
 const peak=Math.max(1,...profile.map(p=>p.value));
 return profile.filter(p=>p.minute>=earliest&&p.minute<=deadline).map(p=>{
  const load=clamp(p.value/peak*scenarioFactor,0,2),extra=peakExtra*load**2;
  const duration=Math.ceil(base+extra),arrival=p.minute+duration;
  return {...p,load,extra,duration,arrival,feasible:arrival+buffer<=deadline};
 }).sort((a,b)=>Number(b.feasible)-Number(a.feasible)||(a.feasible&&b.feasible?a.duration-b.duration||Math.abs(a.minute-preferred)-Math.abs(b.minute-preferred):a.arrival-b.arrival)||a.minute-b.minute);
}
// Compare separate objectives rather than hiding a preference penalty in the score.
export function departureChoices(rows,preferred){
 const feasible=rows.filter(r=>r.feasible), near=(a,b)=>Math.abs(a.minute-preferred)-Math.abs(b.minute-preferred)||a.duration-b.duration||a.minute-b.minute;
 const reference=[...rows].sort(near)[0];
 const fastest=[...feasible].sort((a,b)=>a.duration-b.duration||near(a,b))[0];
 const closest=[...feasible].sort(near)[0];
 const latest=[...feasible].sort((a,b)=>b.minute-a.minute)[0];
 // An explicit 2-minute tradeoff, not a hidden preference penalty.
 const balanced=fastest?[...feasible].filter(r=>r.duration<=fastest.duration+2).sort(near)[0]:undefined;
 return {fastest,closest,latest,balanced,reference};
}
// Queue dynamics in 15-minute intervals. Demand is conserved except explicitly removed trips.
export function shiftDemand(counts,share,modeShift){const demand=counts.map(v=>v*(1-modeShift));const peak=demand.indexOf(Math.max(...demand));const shift=demand[peak]*share;const neighbors=[peak-1,peak+1].filter(i=>i>=0&&i<demand.length);if(neighbors.length){demand[peak]-=shift;neighbors.forEach(i=>demand[i]+=shift/neighbors.length)}return demand}
export function simulateQueue(demand,capacity){if(!Number.isFinite(capacity)||capacity<=0||demand.some(n=>!Number.isFinite(n)||n<0))throw Error("Invalid demand or capacity");let queue=0,totalDelay=0,peakQueue=0;const queues=[];for(const n of demand){const prior=queue;queue=Math.max(0,queue+n-capacity);totalDelay+=(prior+queue)/2*15;peakQueue=Math.max(peakQueue,queue);queues.push(queue)}// continue after horizon with zero arrivals to clear residual backlog
let tail=queue;while(tail>0){const next=Math.max(0,tail-capacity);totalDelay+=(tail+next)/2*15;tail=next}return{queues,totalDelay,peakQueue,endingQueue:queue,total: demand.reduce((s,n)=>s+n,0)}}
export const clock=m=>{let h=Math.floor(m/60)%24;return `${h%12||12}:${String(m%60).padStart(2,'0')} ${h<12?'AM':'PM'}`};
export const parseTime=s=>{if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))return NaN;const [h,m]=s.split(':').map(Number);return h*60+m};

// Greedy bounded redistribution: each original trip can move at most one 15-min bin.
export function optimizeDemand(counts,share,modeShift,capacity){
 const start=counts.map(v=>v*(1-modeShift)), demand=[...start], moved=start.map(()=>0);let score=simulateQueue(demand,capacity).totalDelay;
 for(let iteration=0;iteration<500;iteration++){
  let best=null;
  for(let i=0;i<start.length;i++)for(const j of [i-1,i+1]){
   if(j<0||j>=start.length)continue;
   const amount=Math.min(10,start[i]*share-moved[i]);if(amount<1e-7)continue;
   const candidate=[...demand];candidate[i]-=amount;candidate[j]+=amount;
   const delay=simulateQueue(candidate,capacity).totalDelay;
   // Modest 1 vehicle-minute coordination penalty per moved trip.
   const benefit=score-delay-amount;
   if(benefit>1e-7&&(!best||benefit>best.benefit))best={i,j,amount,candidate,delay,benefit};
  }
  if(!best)break;demand.splice(0,demand.length,...best.candidate);moved[best.i]+=best.amount;score=best.delay;
 }
 return {demand,moved:moved.reduce((a,b)=>a+b,0),movedByBin:moved};
}

// Independent policy comparison using a common demand profile and baseline capacity.
export function comparePolicies(counts,{share,modeShift,capacity,capacityGain=0}){
 if(![share,modeShift,capacityGain].every(Number.isFinite)||share<0||share>1||modeShift<0||modeShift>1||capacityGain<0||capacityGain>1)throw Error('Invalid policy assumptions');
 const base=simulateQueue(counts,capacity);
 const build=(id,name,demand,cap,moved=0)=>({id,name,demand,capacity:cap,moved,removed:base.total-demand.reduce((s,n)=>s+n,0),...simulateQueue(demand,cap)});
 const stagger=optimizeDemand(counts,share,0,capacity),mixed=optimizeDemand(counts,share,modeShift,capacity);
 const policies=[build('baseline','No intervention',counts,capacity),build('stagger','Stagger departures',stagger.demand,capacity,stagger.moved),build('mode','Reduce car trips',counts.map(v=>v*(1-modeShift)),capacity),build('capacity','Increase capacity',counts,capacity*(1+capacityGain)),build('combined','Stagger + mode shift',mixed.demand,capacity,mixed.moved)];
 return {base,policies};
}
// Value-of-time and tailpipe idling equivalents, not actual economic/emissions forecasts.
export function policyBenefits(base,policy,{valuePerHour=20,idleGallons=.35,engineShare=.7}={}){
 const hours=(base.totalDelay-policy.totalDelay)/60;
 return {hours,timeValue:hours*valuePerHour,idleFuel:hours*idleGallons*engineShare,co2Kg:hours*idleGallons*engineShare*8.887,shiftHours:policy.moved/4};
}
// Select operational option by delay + explicit schedule displacement cost, excluding hypothetical construction.
export function recommendPolicy(policies){return [...policies].filter(p=>p.id!=='capacity').sort((a,b)=>(a.totalDelay+a.moved*15)-(b.totalDelay+b.moved*15)||a.removed-b.removed||a.moved-b.moved)[0]}
