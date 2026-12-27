import {plan,saveTicket,seedTickets,dataset,categoryNames} from './agent.mjs';
const cases=[
 {title:"Routine report",description:"The classroom wall socket has no electricity and the ceiling lights flicker.",location:"Engineering Block Room 204",impact:"group"},
 {title:"Possible duplicate",description:"Campus Wi-Fi network keeps disconnecting in the library.",location:"Central Library Floor 2",impact:"group"},
 {title:"Safety hazard",description:"There are sparks and a burning smell from a wall socket near my desk.",location:"Physics Lab Room 101",impact:"group"},
 {title:"Unclear report",description:"Something is not right.",location:"",impact:"individual"}
];
let tickets=structuredClone(seedTickets);
const runs=[];
for(const c of cases){
 const result=plan(c,tickets);
 let draft;
 if(result.next==="DRAFT"){draft=saveTicket(result,tickets,new Date("2026-12-27T12:50:00Z")); tickets.push(draft);}
 runs.push({input:c,...result,categoryLabel:categoryNames[result.prediction.category],draft});
}
console.log(JSON.stringify({model:{algorithm:"Multinomial Naive Bayes",trainingExamples:Object.values(dataset).flat().length,labels:Object.keys(dataset)},runs,register:tickets},null,2));
