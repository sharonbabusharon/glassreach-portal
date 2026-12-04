import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir=path.dirname(fileURLToPath(import.meta.url));
const dataFile=path.join(dir,'data','portal.json');
const seedFile=path.join(dir,'data','seed.json');

export async function readStore(){
  try{return JSON.parse(await fs.readFile(dataFile,'utf8'));}
  catch{const leads=JSON.parse(await fs.readFile(seedFile,'utf8'));const initial={leads,threads:[],activity:[],notifications:[],settings:{morningCheck:'08:00',signature:'Your Name\nProject Promoter – Proposed Toughened Glass Manufacturing Facility\nIndia',senderName:'Your Name',senderEmail:'',phone:'',location:'India',provisionalSite:'To be confirmed',procurementTimeline:'8–10 months',budgetCeilingEur:200000,projectStage:'Pre-incorporation machinery and technical-feasibility evaluation'}};await writeStore(initial);return initial;}
}
export async function writeStore(data){await fs.mkdir(path.dirname(dataFile),{recursive:true});await fs.writeFile(dataFile,JSON.stringify(data,null,2));}
export async function mutate(fn){const data=await readStore();await fn(data);await writeStore(data);return data;}
