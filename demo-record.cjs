/* Reproducible local Chromium browser walkthrough, no personal data or network calls.
 * Requires Node, playwright and Chromium; ffmpeg for packaging.
 * Usage: node demo-record.cjs /tmp/campuscare-frames
 */
const { chromium } = require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs/promises"),path=require("node:path"),http=require("node:http");
const ROOT=__dirname, out=process.argv[2]||"/tmp/campuscare-frames";
let frame=0;
const server=http.createServer(async(req,res)=>{
 try{
 const p=req.url==="/"?"index.html":String(req.url).slice(1);
 if(!["index.html","style.css","app.mjs","agent.mjs"].includes(p)){res.writeHead(404).end();return}
 const mime=p.endsWith(".html")?"text/html":p.endsWith(".css")?"text/css":"text/javascript";
 res.writeHead(200,{"Content-Type":mime});res.end(await fs.readFile(path.join(ROOT,p)));
 }catch(e){res.writeHead(500).end()}
});
(async()=>{
 await fs.mkdir(out,{recursive:true});
 await new Promise((r,j)=>{server.once("error",j);server.listen(0,"127.0.0.1",r)});
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",args:["--no-sandbox","--disable-dev-shm-usage"]});
 const context=await browser.newContext({viewport:{width:1440,height:960},acceptDownloads:true});
 const page=await context.newPage();let errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 const url="http://127.0.0.1:"+server.address().port;
 await page.goto(url);await page.waitForSelector("#ticketRows tr");assert.equal(await page.locator("#ticketRows tr").count(),3);
 await page.evaluate(()=>{
   const cursor=document.createElement("div");cursor.id="demoCursor";Object.assign(cursor.style,{position:"fixed",zIndex:"100000",width:"26px",height:"26px",border:"3px solid #e65040",borderRadius:"50%",boxShadow:"0 0 0 2px white",pointerEvents:"none",display:"none",transform:"translate(-50%,-50%)"});document.body.append(cursor);
   window.addEventListener("mousemove",e=>{cursor.style.display="block";cursor.style.left=e.clientX+"px";cursor.style.top=e.clientY+"px"},true);
   const bar=document.createElement("div");bar.id="demoCaption";Object.assign(bar.style,{position:"fixed",zIndex:"99999",bottom:"0",left:"0",right:"0",padding:"17px 32px",background:"#102c30f2",color:"white",font:"600 22px/1.35 system-ui",textAlign:"center",pointerEvents:"none",boxShadow:"0 -2px 14px #0b171a40"});document.body.append(bar);
 });
 const setCaption=async(t)=>page.evaluate(t=>document.querySelector("#demoCaption").textContent=t,t);
 const fps=4;
 async function capture(seconds){
  for(let i=0;i<seconds*fps;i++){
   await page.screenshot({path:path.join(out,`frame-${String(frame++).padStart(5,"0")}.jpg`),type:"jpeg",quality:82,animations:"disabled"});
   // Screenshots of actual UI frames at a fixed cadence; no interpolation of content.
   await page.waitForTimeout(35);
  }
 }
 async function cursorClick(selector){
   const loc=page.locator(selector);await loc.scrollIntoViewIfNeeded();const b=await loc.boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await capture(0.5);await loc.click();await capture(0.5);
 }
 await setCaption("CampusCare Relay · an original local AI agent for campus maintenance triage");await capture(6);
 await page.locator(".workspace").evaluate(x=>x.scrollIntoView({block:"start"}));
 await setCaption("Start with a natural-language report, location, and impact. The examples are fictional.");await cursorClick("#sampleNew");await capture(5);
 await setCaption("Run triage: a trained Naive Bayes classifier, safety policy, duplicate search, and planner execute locally.");await cursorClick("#reportForm button[type=submit]");await capture(5);
 assert.equal((await page.locator(".decision h3").textContent()),"Create a local ticket draft");
 await setCaption("The recommendation explains category, service route, priority, and a human-review target.");await capture(5);
 await page.locator(".traceHeading").evaluate(x=>x.scrollIntoView({block:"center"}));await setCaption("The tool trace exposes what each step actually produced. No hidden remote dispatch.");await capture(5);
 await setCaption("After a human checks the recommendation, save the draft in the local register.");await cursorClick("#saveDraft");await page.locator(".tickets").evaluate(x=>x.scrollIntoView({block:"start"}));await capture(5);
 assert.equal(await page.locator("#ticketRows tr").count(),4);assert.ok((await page.locator("#ticketRows").textContent()).includes("CC-104"));
 await setCaption("Duplicate detection: matching category + exact normalized location + synonym-normalized term similarity.");await cursorClick("#sampleDupe");await cursorClick("#reportForm button[type=submit]");await page.locator(".decision").evaluate(x=>x.scrollIntoView({block:"center"}));await capture(6);assert.equal(await page.locator(".decision h3").textContent(),"Review a possible duplicate");assert.equal(await page.locator("#saveDraft").count(),0);
 await setCaption("Safety override: sparks and burning smell cause immediate human escalation—not an automatic report to emergency services.");await cursorClick("#sampleUrgent");await cursorClick("#reportForm button[type=submit]");await page.locator(".decision").evaluate(x=>x.scrollIntoView({block:"center"}));await capture(6);assert.equal(await page.locator(".decision h3").textContent(),"Get immediate human help");
 await setCaption("Uncertain or incomplete reports trigger clarification instead of confident guesses.");await cursorClick("#sampleUnclear");await cursorClick("#reportForm button[type=submit]");await page.locator(".decision").evaluate(x=>x.scrollIntoView({block:"center"}));await capture(6);assert.equal(await page.locator(".decision h3").textContent(),"Ask for clarification");
 await setCaption("The agent runs offline after first load; drafts are browser-local. No API key or private datasets.");await page.locator(".tickets").evaluate(x=>x.scrollIntoView({block:"start"}));await capture(4);
 const downloadPromise=page.waitForEvent("download");await page.locator("#exportBtn").click();const download=await downloadPromise;const downloadPath=await download.path();const doc=JSON.parse(await fs.readFile(downloadPath,"utf8"));assert.equal(doc.tickets.length,4);
 await page.reload();assert.equal(await page.locator("#ticketRows tr").count(),4);
 await page.evaluate(()=>{const bar=document.createElement("div");bar.id="demoCaption";Object.assign(bar.style,{position:"fixed",zIndex:"99999",bottom:"0",left:"0",right:"0",padding:"17px 32px",background:"#102c30f2",color:"white",font:"600 22px/1.35 system-ui",textAlign:"center"});document.body.append(bar)});
 await page.locator(".tickets").evaluate(x=>x.scrollIntoView({block:"center"}));await setCaption("Persistence verified after refresh. A JSON export is also available. Fictional prototype; review by a human is essential.");await capture(6);
 await page.setViewportSize({width:390,height:844});await page.goto(url);
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth),true);
 await page.locator("#sampleNew").click();await page.locator("#reportForm button[type=submit]").click();assert.equal(await page.locator(".decision h3").textContent(),"Create a local ticket draft");
 await page.screenshot({path:path.join(out,"mobile.png")});
 assert.deepEqual(errors,[]);
 await browser.close();server.close();
 console.log("Browser flow PASS: 4 decisions, save and refresh, JSON export, mobile layout, no page errors. Captured",frame,"frames at",fps,"fps.");
})().catch(err=>{console.error(err);server.close();process.exit(1)});
