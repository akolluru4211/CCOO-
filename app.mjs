import {categoryNames,predict,plan,saveTicket,seedTickets} from "./agent.mjs";
const $=id=>document.getElementById(id);
const STORAGE="campuscare-relay-v1";
let tickets;
try{const item=JSON.parse(localStorage.getItem(STORAGE));tickets=Array.isArray(item)?item:structuredClone(seedTickets)}catch{tickets=structuredClone(seedTickets)}
let current=null;
function persist(){try{localStorage.setItem(STORAGE,JSON.stringify(tickets));return true}catch{return false}}
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n}
function renderTickets(){
  $("ticketRows").replaceChildren();
  for(const t of tickets.slice().reverse()){
    const row=node("tr"), id=node("td",t.id,"id");
    const text=node("td",t.description);text.append(node("small",categoryNames[t.category]||t.category,"subtext"));
    const p=node("td");p.append(node("span",t.priority,"badge "+String(t.priority).toLowerCase()));
    row.append(id,text,node("td",t.location),p,node("td",t.status));$("ticketRows").append(row);
  }
}
function mkMetric(label,content,sub){
  const item=node("div",undefined,"metric");item.append(node("span",label),node("strong",content));
  if(sub)item.append(node("strong",sub,"confidence"));return item;
}
const names={DRAFT:"Create a local ticket draft",CLARIFY:"Ask for clarification",REVIEW_DUPLICATE:"Review a possible duplicate",ESCALATE:"Get immediate human help"};
function renderResult(r){
  current=r;
  const body=$("resultBody");
  body.className="";
  body.replaceChildren();
  const decision=node("div",undefined,"decision "+(r.next==="ESCALATE"?"danger":r.next==="CLARIFY"||r.next==="REVIEW_DUPLICATE"?"warn":""));
  decision.append(node("div","AGENT DECISION / "+r.next,"eyebrow"),node("h3",names[r.next]),node("p",r.rationale));
  if(r.next==="ESCALATE")decision.append(node("p",r.safety.reason));
  if(r.next==="CLARIFY"||r.questions.length){
    const q=node("ul",undefined,"questions");for(const x of r.questions)q.append(node("li",x));decision.append(q);
  }
  if(r.duplicate)decision.append(node("p",`${r.duplicate.ticket.id} · ${r.duplicate.ticket.description} · ${r.duplicate.ticket.location}. A possible match, not a verified duplicate.`));
  body.append(decision);
  const metrics=node("div",undefined,"metrics");
  metrics.append(mkMetric("Most likely category",categoryNames[r.prediction.category],Math.round(100*r.prediction.confidence)+"% uncalibrated posterior"),
    mkMetric("Service route",r.route),
    mkMetric("Review priority",r.safety.priority+" · "+r.safety.title),
    mkMetric("Suggested target",r.safety.minutes===0?"Immediately":r.safety.minutes===60?"Within 1 hour":r.safety.minutes===480?"Within 8 hours":"Within 24 hours","Fictional demo SLA"));
  body.append(metrics);
  const trace=node("ol",undefined,"toolTrace");
  body.append(node("h4","Tool trace · executed locally","traceHeading"));
  for(const item of r.trace){
    const li=node("li");li.append(node("strong",item.tool),node("span",item.status,item.status==="ESCALATE"?"escalate":item.status!=="OK"?"review":""),node("p",item.summary));trace.append(li);
  }
  body.append(trace);
  const actions=node("div",undefined,"result-actions");
  if(r.next==="DRAFT"||r.next==="ESCALATE"){
    const save=node("button","Save local draft","primary");save.type="button";save.id="saveDraft";
    if(!r.location||r.description.length<12){save.disabled=true;save.title="Complete location and description first";}
    save.onclick=()=>{
      try{const ticket=saveTicket(r,tickets);tickets.push(ticket);const saved=persist();renderTickets();save.disabled=true;save.textContent="Saved "+ticket.id;const message="Saved local draft "+ticket.id+(saved?". No message was sent.":". Browser storage unavailable; export JSON before closing.");$("status").textContent=message;actions.append(node("small",message))}
      catch(e){$("status").textContent=e.message;actions.append(node("small",e.message))}
    };
    actions.append(save,node("small","Human confirmation required. No external notification."));
  }else{actions.append(node("small",r.next==="CLARIFY"?"Update the form and re-run triage.":"Review the matching ticket; no redundant draft will be created."))}
  body.append(actions);
}
$("reportForm").addEventListener("submit",e=>{
  e.preventDefault();
  const report={description:$("description").value,location:$("location").value,impact:$("impact").value,danger:$("danger").checked};
  renderResult(plan(report,tickets));
});
const samples={
  sampleNew:{description:"The classroom wall socket has no electricity and the ceiling lights flicker.",location:"Engineering Block Room 204",impact:"group"},
  sampleDupe:{description:"Campus Wi-Fi network keeps disconnecting in the library.",location:"Central Library Floor 2",impact:"group"},
  sampleUrgent:{description:"There are sparks and a burning smell from a wall socket near my desk.",location:"Physics Lab Room 101",impact:"group"},
  sampleUnclear:{description:"Something is not right.",location:"",impact:"individual"},
};
for(const [id,s] of Object.entries(samples))$(id).addEventListener("click",()=>{
  $("description").value=s.description;$("location").value=s.location;$("impact").value=s.impact;$("danger").checked=false;$("description").focus();
});
$("exportBtn").onclick=()=>{
  const output={notice:"Fictional demo; drafts stored locally, no real dispatch",exportedAt:new Date().toISOString(),tickets};
  const link=document.createElement("a");link.href=URL.createObjectURL(new Blob([JSON.stringify(output,null,2)],{type:"application/json"}));link.download="campuscare-tickets.json";link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
$("resetBtn").onclick=()=>{if(!confirm("Clear your local drafts and restore three fictional sample tickets?"))return;tickets=structuredClone(seedTickets);persist();renderTickets();$("status").textContent="Sample register restored."};
renderTickets();
