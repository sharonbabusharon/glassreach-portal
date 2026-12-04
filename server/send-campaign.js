import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {readStore,writeStore} from './store.js';
import {sendMail} from './mail.js';
import {getDraft} from './drafts.js';

const dir=path.dirname(fileURLToPath(import.meta.url));
const stateFile=path.join(dir,'data','campaign-state.json');
const logFile=path.join(dir,'data','campaign.log');
const batchSize=3;
const gapMs=20*60*1000;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const stamp=()=>new Date().toISOString();
async function log(message){await fs.appendFile(logFile,`[${stamp()}] ${message}\n`,'utf8');console.log(message);}
async function saveState(state){await fs.writeFile(stateFile,JSON.stringify({...state,updatedAt:stamp()},null,2));}

async function main(){
  let data=await readStore();
  const signature=data.settings.signature;
  const queue=data.leads.filter(lead=>!data.threads.some(t=>t.leadId===lead.id&&t.direction==='out'));
  const state={status:'running',startedAt:stamp(),total:queue.length,sent:0,failed:0,nextBatchAt:null};
  await saveState(state);
  await log(`Campaign started with ${queue.length} unsent suppliers.`);
  for(let i=0;i<queue.length;i+=batchSize){
    const batch=queue.slice(i,i+batchSize);
    await log(`Starting batch ${Math.floor(i/batchSize)+1}: ${batch.map(x=>x.company).join(', ')}`);
    for(const lead of batch){
      try{
        data=await readStore();
        if(data.threads.some(t=>t.leadId===lead.id&&t.direction==='out')){await log(`Skipped ${lead.company}; already recorded as sent.`);continue;}
        const draft=getDraft(lead,'initial',signature);
        const info=await sendMail({to:lead.email,subject:draft.subject,text:draft.text});
        data=await readStore();
        const current=data.leads.find(x=>x.id===lead.id);
        current.status='Emailed'; current.lastContact=stamp(); current.nextFollowUp=new Date(Date.now()+3*86400000).toISOString();
        data.threads.unshift({id:crypto.randomUUID(),leadId:lead.id,direction:'out',subject:draft.subject,text:draft.text,at:stamp(),externalId:info.messageId});
        data.activity.unshift({id:crypto.randomUUID(),type:'email',message:`Email sent to ${lead.company}`,leadId:lead.id,at:stamp()});
        await writeStore(data); state.sent+=1; await saveState(state); await log(`Sent to ${lead.company} <${lead.email}> (${info.messageId}).`);
      }catch(error){state.failed+=1;state.status='stopped';state.error=error.message;await saveState(state);await log(`STOPPED on ${lead.company}: ${error.message}`);process.exitCode=1;return;}
    }
    if(i+batchSize<queue.length){state.nextBatchAt=new Date(Date.now()+gapMs).toISOString();await saveState(state);await log(`Batch complete. Next batch at ${state.nextBatchAt}.`);await pause(gapMs);state.nextBatchAt=null;}
  }
  state.status='complete';state.completedAt=stamp();await saveState(state);await log(`Campaign complete. Sent ${state.sent}; failed ${state.failed}.`);
}

main().catch(async error=>{await log(`FATAL: ${error.message}`);process.exitCode=1;});
