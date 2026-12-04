import nodemailer from 'nodemailer';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';

const bool=v=>String(v).toLowerCase()==='true';
export function mailConfigured(){return Boolean(process.env.SMTP_HOST&&process.env.SMTP_USER&&process.env.SMTP_PASS&&process.env.IMAP_HOST&&process.env.IMAP_USER&&process.env.IMAP_PASS);}
export async function sendMail({to,subject,text}){
  if(!mailConfigured()) throw new Error('Mailbox is not configured. Copy .env.example to .env and add SMTP/IMAP app-password settings.');
  const transport=nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),secure:bool(process.env.SMTP_SECURE),auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}});
  return transport.sendMail({from:process.env.MAIL_FROM||process.env.SMTP_USER,to,subject,text});
}
export async function checkReplies(leads,lastCheck){
  if(!mailConfigured()) throw new Error('Mailbox is not configured.');
  const client=new ImapFlow({host:process.env.IMAP_HOST,port:Number(process.env.IMAP_PORT||993),secure:bool(process.env.IMAP_SECURE??true),auth:{user:process.env.IMAP_USER,pass:process.env.IMAP_PASS},logger:false});
  const replies=[]; await client.connect(); const lock=await client.getMailboxLock('INBOX');
  try{
    const since=lastCheck?new Date(lastCheck):new Date(Date.now()-14*86400000);
    for await(const msg of client.fetch({since},{uid:true,envelope:true,source:true,internalDate:true})){
      const parsed=await simpleParser(msg.source); const from=(parsed.from?.value?.[0]?.address||'').toLowerCase();
      const lead=leads.find(l=>from===l.email.toLowerCase()||from.endsWith('@'+new URL(l.website).hostname.replace(/^www\./,'')));
      if(lead) replies.push({id:`${msg.uid}-${lead.id}`,leadId:lead.id,company:lead.company,from,subject:parsed.subject||'(no subject)',text:(parsed.text||'').slice(0,5000),receivedAt:(msg.internalDate||new Date()).toISOString(),uid:msg.uid});
    }
  } finally{lock.release();await client.logout();}
  return replies;
}
