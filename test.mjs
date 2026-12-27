import assert from "node:assert/strict";
import {train,dataset,predict,plan,seedTickets,saveTicket,safetyCheck} from "./agent.mjs";

const tests=[];
function test(name,fn){fn();tests.push(name);console.log("PASS", name)}
const held=[
["electrical","overheated socket gives off smoke"],
["electrical","light switch does not turn on ceiling fixture"],
["plumbing","tap is leaking water inside washroom"],
["plumbing","sink drain clogged and water is pooling"],
["network","wireless access point drops internet connection"],
["network","wifi router is offline"],
["accessibility","wheelchair ramp has an obstructed path"],
["accessibility","accessible entrance door opener no longer works"],
["cleanliness","rubbish piled beside overflowing trash bin"],
["cleanliness","please clean the sticky dirty floor"],
["general","desk leg cracked and table wobbles"],
["general","broken window latch needs repair"],
];
test("all 120 labeled synthetic training examples exist",()=>assert.equal(Object.values(dataset).flat().length,120));
let correct=0;for(const [expected,text] of held){const pred=predict(text);if(pred.category===expected)correct++;console.log("holdout:",expected,pred.category,pred.confidence.toFixed(3),pred.uncertain?"review":"");}
test("held-out synthetic examples route above 75% (not field accuracy)",()=>assert.ok(correct>=9));
console.log("Held out synthetic model accuracy:",correct+"/"+held.length);
test("routine report yields actionable draft",()=>{let r=plan({description:"The classroom wall socket has no electricity and the ceiling lights flicker.",location:"Engineering Block Room 204",impact:"group"});assert.equal(r.next,"DRAFT");assert.equal(r.prediction.category,"electrical");assert.equal(r.safety.priority,"P3");assert.equal(r.route,"Electrical maintenance");assert.equal(r.trace.length,4);});
test("duplicate report selects existing same-location ticket",()=>{let r=plan({description:"Campus Wi-Fi network keeps disconnecting in the library.",location:"Central Library Floor 2",impact:"group"});assert.equal(r.next,"REVIEW_DUPLICATE");assert.equal(r.duplicate.ticket.id,"CC-101");assert.throws(()=>saveTicket(r,seedTickets));});
test("duplicate is not selected at a different location",()=>{let r=plan({description:"Campus wifi disconnecting in library",location:"Other Hall Floor 2",impact:"group"});assert.equal(r.next,"DRAFT");assert.equal(r.duplicate,null)});
test("hazard overrides routing and duplicate decision",()=>{let r=plan({description:"There are sparks and a burning smell from a wall socket near my desk.",location:"Physics Lab Room 101",impact:"group"});assert.equal(r.next,"ESCALATE");assert.equal(r.safety.priority,"P1");});
test("unclear report asks clarifying questions",()=>{let r=plan({description:"Something is not right.",location:"",impact:"individual"});assert.equal(r.next,"CLARIFY");assert.ok(r.questions.length>=2);assert.throws(()=>saveTicket(r,seedTickets))});
test("location is required for local draft",()=>{let r=plan({description:"The socket sparks and has a burning smell",location:"",impact:"individual"});assert.equal(r.next,"ESCALATE");assert.throws(()=>saveTicket(r,seedTickets))});
test("routine save results in unique ID and review deadline",()=>{let r=plan({description:"The classroom wall socket has no electricity and the ceiling lights flicker.",location:"Engineering Block Room 204",impact:"group"});let draft=saveTicket(r,seedTickets,new Date("2026-12-27T10:00:00Z"));assert.equal(draft.id,"CC-104");assert.equal(draft.reviewBy,"2026-12-27T18:00:00.000Z")});
test("manual hazard flag triggers P1",()=>assert.equal(safetyCheck("ambiguous situation","individual",true).priority,"P1"));
test("unseen text is intentionally uncertain",()=>assert.equal(predict("qzx blorb").uncertain,true));
console.log("Passed",tests.length,"tests");
