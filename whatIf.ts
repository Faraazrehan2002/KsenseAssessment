import fetch, { Headers } from "node-fetch";
const BASE = "https://assessment.ksensetech.com";
const API_KEY = process.env.API_KEY || "ak_0e80f37853886b7a74e06bdc6edcd22422fd677c8c5f66e3";

type P = { patient_id?: string; blood_pressure?: unknown; temperature?: unknown; age?: unknown; };

async function httpGet(url: string, headers: Record<string,string>) {
  let a=0,d=400; while(true){ a++; try{
    const r=await fetch(url,{headers:new Headers(headers)});
    if([429,500,503].includes(r.status)){ if(a>=6) throw new Error(`HTTP ${r.status}`); await new Promise(s=>setTimeout(s,d)); d=Math.min(d*2,4000); continue; }
    if(!r.ok) throw new Error(`HTTP ${r.status} ${r.statusText}`);
    return await r.json();
  }catch(e){ if(a>=6) throw e; await new Promise(s=>setTimeout(s,d)); d=Math.min(d*2,4000); } }
}

function parseBP(raw: unknown){ if(raw==null) return {valid:false};
  const s=String(raw).trim(); const m=s.match(/^(\d+)?\s*\/\s*(\d+)?$/); if(!m) return {valid:false};
  const sys=m[1]!=null?Number(m[1]):undefined, dia=m[2]!=null?Number(m[2]):undefined;
  if(sys==null||dia==null||Number.isNaN(sys)||Number.isNaN(dia)) return {valid:false};
  return {sys,dia,valid:true};
}
function bpScore(raw: unknown){ const {sys,dia,valid}=parseBP(raw); if(!valid) return {score:0,invalid:true};
  if(sys!<120 && dia!<80) return {score:1,invalid:false};
  if(sys!>=120 && sys!<=129 && dia!<80) return {score:2,invalid:false};
  if((sys!>=130 && sys!<=139)||(dia!>=80 && dia!<=89)) return {score:3,invalid:false};
  if(sys!>=140 || dia!>=90) return {score:4,invalid:false};
  return {score:0,invalid:false};
}
function tempScore(raw: unknown){ if(raw==null||raw==="") return {score:0,invalid:true,isFever:false};
  const n=Number(raw); if(Number.isNaN(n)) return {score:0,invalid:true,isFever:false};
  if(n<=99.5) return {score:0,invalid:false,isFever:false};
  if(n>=99.6&&n<=100.9) return {score:1,invalid:false,isFever:true};
  return {score:2,invalid:false,isFever:true};
}

// Two age variants:
function ageA(raw: unknown){ // current (yours): <40 => 1
  if(raw==null||raw==="") return {score:0,invalid:true}; const n=Number(raw); if(Number.isNaN(n)) return {score:0,invalid:true};
  if(n>65) return {score:2,invalid:false}; return {score:1,invalid:false};
}
function ageB(raw: unknown){ // what-if: <40 => 0
  if(raw==null||raw==="") return {score:0,invalid:true}; const n=Number(raw); if(Number.isNaN(n)) return {score:0,invalid:true};
  if(n<40) return {score:0,invalid:false}; if(n<=65) return {score:1,invalid:false}; return {score:2,invalid:false};
}

async function fetchAll(){
  const hdr={"x-api-key":API_KEY}; let page=1,limit=20,all:P[]=[];
  while(true){ const j:any=await httpGet(`${BASE}/api/patients?page=${page}&limit=${limit}`,hdr);
    const data:P[]=Array.isArray(j?.data)?j.data:[]; all.push(...data);
    const hasNext=Boolean(j?.pagination?.hasNext), totalPages=Number(j?.pagination?.totalPages ?? NaN);
    if(hasNext===true){page++;continue;} if(!Number.isNaN(totalPages)&&page<totalPages){page++;continue;} break; }
  return all;
}

(async()=>{
  const ps=await fetchAll();
  const idsA:string[]=[], idsB:string[]=[];
  for(const p of ps){
    const id=String(p.patient_id??"").trim(); if(!id) continue;
    const bp=bpScore(p.blood_pressure), t=tempScore(p.temperature), aA=ageA(p.age), aB=ageB(p.age);
    const totA=bp.score+t.score+aA.score, totB=bp.score+t.score+aB.score;
    if(totA>=4) idsA.push(id);
    if(totB>=4) idsB.push(id);
  }
  const uniq=(arr:string[])=>[...new Set(arr)];
  const A=uniq(idsA), B=uniq(idsB);
  console.log({count_current:A.length, count_whatIf:B.length});
  console.log("First few whatIf IDs:", B.slice(0,10));
})();
