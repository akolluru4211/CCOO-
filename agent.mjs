/**
 * CampusCare Relay — local, inspectable maintenance triage agent.
 * Model: multinomial Naive Bayes learned from synthetic examples; not an LLM.
 * All actions are advisory/local only; human confirmation required to save a ticket.
 */
export const dataset = {
  electrical: [
    "lights flicker in the classroom", "power socket stopped working", "fan switch broken",
    "electrical outlet sparks near desk", "computer lab breaker trips", "ceiling light burnt out",
    "projector power supply fault", "switchboard overheats burning smell", "corridor light fails",
    "charging socket has loose wiring", "exposed electrical wire near panel", "room fan not switching on",
    "power cut affecting lecture hall", "bulb broken in walkway", "electric shock from appliance",
    "light fixture buzzing and hot", "wall outlet has no electricity", "air conditioner has electrical fault",
    "extension cord emits smoke", "electrical panel damaged"
  ],
  plumbing: [
    "water leaking from tap", "broken bathroom faucet", "toilet will not flush",
    "pipe burst flooding washroom", "drinking water dispenser leaking", "sink drain blocked",
    "water pressure low in shower", "water pooling near bathroom pipe", "tap keeps dripping",
    "toilet overflowing into corridor", "water tank overflow", "washbasin clogged with water",
    "plumbing valve damaged", "washroom floor flooded", "water cooler empty",
    "pipe leaks behind wall", "sink has no running water", "sewage smell from drain",
    "water supply unavailable", "restroom tap broken"
  ],
  network: [
    "wifi not connecting in library", "internet keeps disconnecting", "computer network unreachable",
    "wireless access point offline", "ethernet port stopped connecting", "campus wifi too slow",
    "router network outage in classroom", "internet connectivity unstable", "computer lab cannot get online",
    "website unreachable due to wifi", "LAN connection failing", "wireless signal weak",
    "network login not working", "hotspot keeps dropping", "no network access in room",
    "internet service down", "connection to campus wifi fails", "access point blinking red",
    "wifi authentication error", "network cable disconnected"
  ],
  accessibility: [
    "wheelchair ramp blocked by furniture", "lift not working for wheelchair user", "accessible entrance locked",
    "elevator inaccessible to disabled student", "tactile paving obstructed", "handrail on stairs loose",
    "accessible toilet blocked", "ramp railing damaged", "wheelchair path obstructed by boxes",
    "automatic door opener broken", "accessible parking blocked", "lift out of service",
    "braille sign missing", "elevator button inaccessible", "disability access gate stuck",
    "wheelchair route too narrow", "step free entrance blocked", "accessible corridor obstruction",
    "handrail missing near ramp", "ramp surface damaged"
  ],
  cleanliness: [
    "dustbin overflowing with rubbish", "garbage scattered outside class", "floor dirty needs cleaning",
    "spilled tea on corridor floor", "bins full and smell bad", "litter near canteen",
    "restroom dirty needs cleaning", "food waste left in classroom", "desk sticky and dirty",
    "trash bags piled outside hostel", "classroom needs sweeping", "canteen floor greasy",
    "clean up spill in hallway", "waste not collected from bin", "dirty floor in library",
    "washroom smells unclean", "dust accumulating in lecture hall", "wet floor after cleaning",
    "garbage collection overdue", "food waste in corridor"
  ],
  general: [
    "broken chair in classroom", "classroom door handle loose", "window glass cracked",
    "desk leg damaged", "broken cupboard hinge", "lecture hall clock stopped",
    "room key lock jammed", "projector screen torn", "ceiling tile fallen",
    "whiteboard marker tray broken", "window latch does not close", "bench damaged",
    "wall paint peeling", "broken shelving unit", "cabinet door loose",
    "classroom table wobbles", "door hinges squeak", "study room furniture broken",
    "ceiling plaster cracked", "notice board damaged"
  ],
};
const stop = new Set("a an and are at be by for from has have i in is it my near of on or our the to up was we with there this that room classroom campus".split(" "));
export function tokens(text) {
  return String(text ?? "").toLowerCase().normalize("NFKD").match(/[a-z0-9]+/g)?.filter(w => !stop.has(w)) || [];
}
const DESK = {
  electrical:"Electrical maintenance", plumbing:"Plumbing & water services", network:"IT service desk",
  accessibility:"Accessibility & facilities", cleanliness:"Housekeeping", general:"General facilities"
};
export const categoryNames = {electrical:"Electrical", plumbing:"Plumbing", network:"Network / IT", accessibility:"Accessibility", cleanliness:"Housekeeping", general:"General facilities"};
export function train(data=dataset) {
  const labels=Object.keys(data), vocabulary=new Set(), counts={}, totals={}, docs={};
  let numDocs=0;
  for(const label of labels){
    counts[label]=Object.create(null); totals[label]=0; docs[label]=data[label].length; numDocs+=docs[label];
    for(const sentence of data[label]){
      for(const term of tokens(sentence)){
        vocabulary.add(term); counts[label][term]=(counts[label][term]||0)+1; totals[label]++;
      }
    }
  }
  return {labels,vocabulary,counts,totals,docs,numDocs};
}
const MODEL = train();
export function predict(text, model=MODEL) {
  const input=tokens(text);
  const known=input.filter(t => model.vocabulary.has(t));
  const scores=model.labels.map(label=>{
    let s=Math.log(model.docs[label]/model.numDocs);
    for(const term of known){
      s += Math.log(((model.counts[label][term]||0)+1)/(model.totals[label]+model.vocabulary.size));
    }
    return {label,score:s};
  });
  const maximum=Math.max(...scores.map(s=>s.score));
  const total=scores.reduce((a,s)=>a+Math.exp(s.score-maximum),0);
  const probabilities=scores.map(s=>({category:s.label,confidence:Math.exp(s.score-maximum)/total})).sort((a,b)=>b.confidence-a.confidence);
  const [best, second]=probabilities;
  return {
    category:best.category, confidence:best.confidence, margin:best.confidence-second.confidence,
    knownTerms:known.length, unknownTerms:input.length-known.length, probabilities,
    uncertain: known.length<2 || best.confidence<0.48 || best.confidence-second.confidence<0.12
  };
}
export function normalizeLocation(text) {
  return String(text??"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
}
const synonymGroups = [
  ["wifi","wireless","internet","network","connectivity"], ["leak","leaking","leaks","dripping","drip"],
  ["tap","faucet"], ["lift","elevator"], ["blocked","clogged","obstructed"],
  ["rubbish","trash","garbage","litter","waste"], ["light","lights","bulb"], ["socket","outlet"],
  ["flicker","flickering","flickers"], ["pipe","pipes"], ["broken","damaged"],
];
const synonymMap = Object.fromEntries(synonymGroups.flatMap(g=>g.map(w=>[w,g[0]])));
function semanticTerms(text) {
  return new Set(tokens(text).map(t=>synonymMap[t]||t).filter(t=>!["stopped","working","issue","problem","not","broken"].includes(t)));
}
function similarity(a,b) {
  const sa=semanticTerms(a), sb=semanticTerms(b);
  const intersection=[...sa].filter(t=>sb.has(t)).length;
  const union=new Set([...sa,...sb]).size;
  return union ? intersection/union : 0;
}
const dangerous = [
  {pattern:/\b(fire|smoke|sparks?|sparking|electric shock|burning smell|exposed (?:live |electrical )?wir(?:e|es|ing)|flood(?:ing|ed)?|gas leak|ceiling (?:collapse|collapsed)|live wires?)\b/i, text:"Potential immediate safety hazard. Avoid contact, move to a safe area, and notify campus emergency/security or local emergency services if danger is immediate."},
];
const urgentRE=/\b(overflow(?:ing)?|pipe burst|burst pipe|elevator trapped|trapped|accessible entrance (?:locked|blocked)|wheelchair (?:ramp|route|path) (?:blocked|obstructed)|outage|all computers|power cut)\b/i;
export function safetyCheck(description, impact="individual", danger=false) {
  const match=dangerous.find(x=>x.pattern.test(description));
  if(danger||match) return {priority:"P1",title:"Safety review",minutes:0,reason:match?.text||"Immediate safety concern reported. Do not attempt repairs. Move to a safe area and contact campus emergency/security."};
  if(urgentRE.test(description)||impact==="many") return {priority:"P2",title:"Urgent review",minutes:60,reason:impact==="many"?"Multiple people or services affected. Human review recommended within one hour.":"Potential access or service disruption; review recommended within one hour."};
  if(impact==="group") return {priority:"P3",title:"Same-day review",minutes:480,reason:"Shared learning space affected; review within eight hours."};
  return {priority:"P4",title:"Routine review",minutes:1440,reason:"No immediate hazard or wider impact indicated. Review within one working day."};
}
export const seedTickets = [
  {id:"CC-101",category:"network",description:"Campus wifi disconnecting in library",location:"Central Library Floor 2",priority:"P3",status:"Open",createdAt:"2026-12-26T09:30:00+05:30"},
  {id:"CC-102",category:"plumbing",description:"Water leaking from tap",location:"Engineering Block Washroom A",priority:"P4",status:"Open",createdAt:"2026-12-26T11:00:00+05:30"},
  {id:"CC-103",category:"accessibility",description:"Wheelchair ramp obstructed by furniture",location:"Main Auditorium Entrance",priority:"P2",status:"Open",createdAt:"2026-12-26T12:15:00+05:30"},
];
export function duplicateSearch(report, tickets, category) {
  const place=normalizeLocation(report.location);
  if(!place) return null;
  const possible=tickets.filter(t=>t.status==="Open"&&normalizeLocation(t.location)===place&&t.category===category)
    .map(t=>({ticket:t,similarity:similarity(report.description,t.description)})).sort((a,b)=>b.similarity-a.similarity);
  return possible[0]?.similarity>=0.35?possible[0]:null;
}
/**
 * Agent planner. Orders tools and selects next action from actual tool results.
 * Confidence is an uncalibrated model posterior, not a guarantee.
 */
export function plan(report, tickets=seedTickets) {
  const trace=[];
  const description=String(report.description||"").trim(), location=String(report.location||"").trim();
  const prediction=predict(description);
  trace.push({tool:"classify_incident",status:prediction.uncertain?"REVIEW":"OK",summary:`Local NB model ranked ${categoryNames[prediction.category]} first (${Math.round(prediction.confidence*100)}% model posterior; ${prediction.knownTerms} recognized tokens).`});
  const safety=safetyCheck(description,report.impact,report.danger);
  trace.push({tool:"check_safety_policy",status:safety.priority==="P1"?"ESCALATE":"OK",summary:`${safety.priority} · ${safety.title}. ${safety.reason}`});
  const duplicate=duplicateSearch(report,tickets,prediction.category);
  trace.push({tool:"search_open_tickets",status:duplicate?"MATCH":"OK",summary:duplicate?`${duplicate.ticket.id}: same location and category; ${Math.round(duplicate.similarity*100)}% term overlap. Human must verify.`:"No similar open ticket at the exact normalized location."});
  const questions=[];
  if(!location || location.length<3) questions.push("Enter the building, floor and room to route accurately.");
  if(description.length<12) questions.push("Describe what is broken and what happens when it is used.");
  if(prediction.uncertain) questions.push("Add one concrete symptom (e.g. water dripping, socket sparks, Wi-Fi disconnects).");
  let next;
  if(safety.priority==="P1"){
    next="ESCALATE";
  } else if(questions.length){
    next="CLARIFY";
  } else if(duplicate){
    next="REVIEW_DUPLICATE";
  } else {
    next="DRAFT";
  }
  const route=prediction.uncertain?"Facilities intake (manual review)":DESK[prediction.category];
  trace.push({tool:"choose_next_action",status:"DECISION",summary:`${next} · Route: ${route}. No external dispatch.`});
  return {next,prediction,safety,duplicate,questions,route,trace,description,location,
    rationale:next==="ESCALATE"?"Safety policy overrides classification and duplicate matching. Do not wait for this prototype to notify anyone.":
      next==="CLARIFY"?"Collect missing evidence before making a confident recommendation.":
      next==="REVIEW_DUPLICATE"?"Review the existing report first to avoid redundant work.":
      "Propose a local draft; a human checks the details before saving."};
}
export function saveTicket(planResult, tickets, now=new Date()) {
  if(!["DRAFT","ESCALATE"].includes(planResult.next)) throw new Error("Clarify or review duplicate first.");
  if(!planResult.location || planResult.description.length<12) throw new Error("Complete report before saving.");
  return {id:"CC-"+(Math.max(100,...tickets.map(t=>Number(t.id?.split("-")[1])||0))+1),
    category:planResult.prediction.category,location:planResult.location,description:planResult.description,
    priority:planResult.safety.priority,route:planResult.route,status:"Open",createdAt:now.toISOString(),
    reviewBy:new Date(now.getTime()+planResult.safety.minutes*60000).toISOString(),
    modelConfidence:planResult.prediction.confidence};
}
