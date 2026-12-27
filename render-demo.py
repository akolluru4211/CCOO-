#!/usr/bin/env python3
"""Render a captioned visual audit of *actual* executed agent outputs.
Not a browser recording. No audio, external media, or invented output."""
import json, os, textwrap, sys
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
data=json.loads(Path("demo-execution.json").read_text())
W,H=1280,720
out=Path(sys.argv[1] if len(sys.argv)>1 else "/tmp/campuscare-demo-scenes");out.mkdir(parents=True,exist_ok=True)
bg="#ecf3f0";ink="#17363a";muted="#45696b";green="#06796d";white="#ffffff";border="#ceded9";amber="#a95a18";red="#a52927"
fonts="/usr/share/fonts/truetype/dejavu/"
def font(sz,bold=False,mono=False):
 return ImageFont.truetype(fonts+("DejaVuSansMono.ttf" if mono else "DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"),sz)
def txt(d,x,y,t,sz=22,color=ink,bold=False,mono=False):d.text((x,y),t,font=font(sz,bold,mono),fill=color)
def lines(d,x,y,text,max_width,sz=21,color=muted,bold=False,spacing=5,mono=False,max_lines=None):
 f=font(sz,bold,mono); words=text.split(); result=[]; line=""
 for word in words:
  candidate=(line+" "+word).strip()
  if d.textlength(candidate,font=f)>max_width and line:result.append(line);line=word
  else:line=candidate
 if line:result.append(line)
 if max_lines and len(result)>max_lines:result=result[:max_lines];result[-1]+="…"
 for i,l in enumerate(result):d.text((x,y+i*(sz+spacing)),l,font=f,fill=color)
 return y+len(result)*(sz+spacing)
def rect(d,xy,fill=white,outline=border,r=18):d.rounded_rectangle(xy,r,fill=fill,outline=outline,width=1)
def base(title,sub,caption,n):
 im=Image.new("RGB",(W,H),bg);d=ImageDraw.Draw(im)
 d.rectangle((0,0,W,65),fill="#17363a");txt(d,35,18,"✳  CAMPUSCARE RELAY",25,"#d7f7e9",True)
 txt(d,840,23,"ACTUAL ENGINE OUTPUT · SYNTHETIC INPUT",14,"#b6dfd6",True)
 txt(d,40,88,title,36,ink,True)
 lines(d,40,138,sub,1190,19,muted,spacing=3)
 d.rectangle((0,H-66,W,H),fill="#102e31");lines(d,40,H-51,caption,1180,19,"#f1faf6",True,spacing=2)
 txt(d,W-55,20,f"{n:02d}",21,"#d7f7e9",True)
 return im,d
def intro():
 im,d=base("From campus complaint to clear action","Original interactive static prototype · developed during 2026 Cosmicraft AI Agent Hackathon",
  "A small agent that runs locally and exposes its actual decision trace. No paid APIs or live campus data.",1)
 rect(d,(40,200,610,590));txt(d,65,223,"THE OVERLOOKED PROBLEM",16,green,True)
 y=lines(d,65,266,"Students report a broken socket, leaking tap or inaccessible ramp in ordinary language. Incomplete and duplicate reports slow triage.",520,26,ink,True)
 txt(d,65,y+22,"Triage before a support ticket exists.",21,green,True)
 rect(d,(638,200,1240,590));txt(d,663,222,"THE AGENT'S FOUR TOOLS",16,green,True)
 steps=[("01","Learned incident classifier"),("02","Safety policy check"),("03","Open-ticket duplicate search"),("04","Next-action planner")]
 for i,(n,s) in enumerate(steps):
  y=261+i*73;rect(d,(663,y,724,y+47),"#def3e9",None,10);txt(d,679,y+10,n,21,green,True);txt(d,746,y+9,s,22,ink,True)
 return im
def run_scene(r,n,show_trace=4):
 cap={"DRAFT":"Human verifies the plan before saving a local draft. Nothing is sent externally.",
 "REVIEW_DUPLICATE":"A possible existing incident is identified; creating a redundant ticket is blocked.",
 "ESCALATE":"Safety rules override model scores. Move to safety and contact human emergency support if needed.",
 "CLARIFY":"Missing evidence or low confidence triggers a question rather than a confident guess."}[r["next"]]
 im,d=base(r["input"]["title"],"Executed: node demo-cli.mjs → actual output from agent.mjs",cap,n)
 rect(d,(40,195,532,626));txt(d,63,214,"INPUT REPORT",15,green,True)
 y=lines(d,63,246,r["input"]["description"],442,25,ink,True)
 y=lines(d,63,y+10,"Location: "+(r["input"]["location"] or "(missing)"),442,17,muted)
 y=lines(d,63,y+6,"Impact: "+r["input"]["impact"],442,17,muted)
 d.line((63,y+13,509,y+13),fill=border,width=2)
 txt(d,63,y+26,"AGENT DECISION",15,green,True)
 decisioncolor=red if r["next"]=="ESCALATE" else amber if r["next"] in ("CLARIFY","REVIEW_DUPLICATE") else green
 yy=lines(d,63,y+55,r["next"],442,25,decisioncolor,True)
 yy=lines(d,63,yy+9,r["route"],442,19,ink,True)
 yy=lines(d,63,yy+5,f"Priority {r['safety']['priority']} · {r['safety']['title']}",442,18,muted)
 if r.get("draft"): txt(d,63,min(yy+6,594),"LOCAL DRAFT: "+r["draft"]["id"],18,green,True)
 if r["next"]=="CLARIFY": lines(d,63,min(yy+4,545),r["questions"][0],442,16,amber,True)
 if r.get("duplicate"): lines(d,63,min(yy+4,560),"Match: "+r["duplicate"]["ticket"]["id"],442,18,amber,True)
 rect(d,(554,195,1240,626));txt(d,577,214,"EXECUTED TOOL TRACE",15,green,True)
 for i,item in enumerate(r["trace"]):
  y=248+i*90
  if i>=show_trace:
   rect(d,(576,y,1219,y+77),"#f4f8f6",None,9);txt(d,592,y+22,"Awaiting next tool…",19,"#829995");continue
  d.line((576,y+78,1219,y+78),fill=border)
  txt(d,578,y,item["tool"],18,ink,True,True)
  f=font(15,True);status=item["status"];color=red if status=="ESCALATE" else amber if status in ("MATCH","REVIEW") else green
  tw=d.textlength(status,font=f);txt(d,1216-tw,y+2,status,15,color,True)
  lines(d,578,y+28,item["summary"],635,16,muted,spacing=2,max_lines=3)
 return im
def summary():
 im,d=base("Verified engine evidence","Actual local run · synthetic inputs only · no production claims",
 "Review the source and demo yourself. The engine never contacts staff or emergency services.",6)
 rect(d,(40,192,620,624));txt(d,65,217,"TECHNICAL VERIFICATION",17,green,True)
 for i,(num,label) in enumerate([("120","Inspectable synthetic training reports"),("11/11","Deterministic engine tests passed"),("12/12","Held-out synthetic examples correct")]):
  y=258+i*102;txt(d,65,y,num,42,green,True);lines(d,235,y+12,label,355,22,ink,True)
 lines(d,65,580,"These synthetic examples do not establish field accuracy.",530,17,amber,True)
 rect(d,(640,192,1240,624));txt(d,665,218,"BOUNDARIES",17,green,True)
 items=["Browser-only draft register with human approval.","No real campus directory, institutional SLA or automatic notifications.","Use de-identified field data with permission and independently validate before rollout.","Code, dataset, tests and demo trace are inspectable. AI-assisted implementation disclosed."]
 y=258
 for item in items:
  txt(d,663,y,"•",22,green,True);y=lines(d,690,y,item,510,20,ink,spacing=4)+22
 return im
scenes=[];k=0
def add(im,duration):
 global k
 name=f"scene-{k:02d}.png";im.save(out/name);scenes.append((name,duration));k+=1
add(intro(),8)
# Each frame renders genuine data; only visual reveal order is staged.
first=data["runs"][0]
for i in range(1,5):add(run_scene(first,2,i),3)
add(run_scene(first,2,4),5)
for i,r in enumerate(data["runs"][1:],3):
 add(run_scene(r,i,4),10)
add(summary(),10)
with open(out/"concat.txt","w") as f:
 for name,duration in scenes:f.write(f"file '{name}'\nduration {duration}\n")
 f.write(f"file '{scenes[-1][0]}'\n")
print("Rendered",len(scenes),"scenes",sum(d for _,d in scenes),"seconds")
