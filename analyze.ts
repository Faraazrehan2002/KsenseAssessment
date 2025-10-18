import fetch, { Headers } from "node-fetch";

const BASE = "https://assessment.ksensetech.com";
const API_KEY = process.env.API_KEY || "ak_0e80f37853886b7a74e06bdc6edcd22422fd677c8c5f66e3";

type Patient = {
  patient_id?: string;
  blood_pressure?: unknown;
  temperature?: unknown;
  age?: unknown;
  [k: string]: any;
};

async function httpGet(url: string, headers: Record<string,string>) {
  let attempt = 0, delay = 400;
  while (true) {
    attempt++;
    try {
      const res = await fetch(url, { headers: new Headers(headers) });
      if ([429,500,503].includes(res.status)) {
        if (attempt >= 6) throw new Error(`HTTP ${res.status} after ${attempt} attempts`);
        await new Promise(r => setTimeout(r, delay));
        delay = Math.min(delay*2, 4000);
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
      return await res.json();
    } catch (e) {
      if (attempt >= 6) throw e;
      await new Promise(r => setTimeout(r, delay));
      delay = Math.min(delay*2, 4000);
    }
  }
}

function parseBP(raw: unknown): { sys?: number; dia?: number; valid: boolean } {
  if (raw == null) return { valid: false };
  const s = String(raw).trim();
  const m = s.match(/^(\d+)?\s*\/\s*(\d+)?$/);
  if (!m) return { valid: false };
  const sys = m[1] != null ? Number(m[1]) : undefined;
  const dia = m[2] != null ? Number(m[2]) : undefined;
  if (sys == null || dia == null || Number.isNaN(sys) || Number.isNaN(dia)) return { valid: false };
  return { sys, dia, valid: true };
}

function bpScore(raw: unknown) {
  const { sys, dia, valid } = parseBP(raw);
  if (!valid) return { score: 0, invalid: true };
  if (sys! < 120 && dia! < 80) return { score: 1, invalid: false };
  if (sys! >= 120 && sys! <= 129 && dia! < 80) return { score: 2, invalid: false };
  if ((sys! >= 130 && sys! <= 139) || (dia! >= 80 && dia! <= 89)) return { score: 3, invalid: false };
  if (sys! >= 140 || dia! >= 90) return { score: 4, invalid: false };
  return { score: 0, invalid: false };
}
function tempScore(raw: unknown) {
  if (raw == null || raw === "") return { score: 0, invalid: true, isFever:false };
  const n = Number(raw);
  if (Number.isNaN(n)) return { score: 0, invalid: true, isFever:false };
  if (n <= 99.5) return { score: 0, invalid: false, isFever:false };
  if (n >= 99.6 && n <= 100.9) return { score: 1, invalid: false, isFever:true };
  return { score: 2, invalid: false, isFever:true };
}
function ageScore(raw: unknown) {
  if (raw == null || raw === "") return { score: 0, invalid: true };
  const n = Number(raw);
  if (Number.isNaN(n)) return { score: 0, invalid: true };
  if (n > 65) return { score: 2, invalid: false };
  return { score: 1, invalid: false };
}

async function fetchAll() {
  const headers = { "x-api-key": API_KEY };
  const limit = 20;
  let page = 1, all: Patient[] = [];
  while (true) {
    const url = `${BASE}/api/patients?page=${page}&limit=${limit}`;
    const json: any = await httpGet(url, headers);
    const data: Patient[] = Array.isArray(json?.data) ? json.data : [];
    all.push(...data);
    const hasNext = Boolean(json?.pagination?.hasNext);
    const totalPages = Number(json?.pagination?.totalPages ?? NaN);
    if (hasNext === true) { page++; continue; }
    if (!Number.isNaN(totalPages) && page < totalPages) { page++; continue; }
    break;
  }
  return all;
}

(async () => {
  const patients = await fetchAll();
  console.log(`Fetched patients: ${patients.length}`);

  // peek first 3 raw records to validate keys
  console.log("Sample records:", patients.slice(0,3));

  let invalidBP=0, invalidTemp=0, invalidAge=0, high=0, fev=0, dq=0;

  for (const p of patients) {
    const id = p.patient_id;
    const bp = bpScore(p.blood_pressure);
    const t  = tempScore(p.temperature);
    const a  = ageScore(p.age);
    const total = bp.score + t.score + a.score;
    if (bp.invalid) invalidBP++;
    if (t.invalid) invalidTemp++;
    if (a.invalid) invalidAge++;
    if (total >= 4) high++;
    if (t.isFever) fev++;
    if (bp.invalid || t.invalid || a.invalid) dq++;
  }

  console.log({ invalidBP, invalidTemp, invalidAge, highRiskCount: high, feverCount: fev, dataQualityCount: dq });
})();
