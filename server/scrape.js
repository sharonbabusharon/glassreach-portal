import * as cheerio from 'cheerio';
const emailRx=/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/ig;
export async function scrapeLead(lead){
  const response=await fetch(lead.website,{headers:{'user-agent':'GlassReach/1.0 contact-research'}}); if(!response.ok) throw new Error(`Website returned ${response.status}`);
  const html=await response.text(); const $=cheerio.load(html); const text=$('body').text().replace(/\s+/g,' ');
  const emails=[...new Set([...(html.match(emailRx)||[]),...(text.match(emailRx)||[])])].filter(x=>!x.includes('example.')).slice(0,10);
  const links=[]; $('a[href]').each((_,a)=>{const href=$(a).attr('href');const label=$(a).text().trim();if(/contact|sales|about|product|machine/i.test(`${href} ${label}`)) links.push({label:label.slice(0,80),href:new URL(href,lead.website).href});});
  return {title:$('title').text().trim(),description:$('meta[name="description"]').attr('content')||'',emails,links:links.slice(0,12),checkedAt:new Date().toISOString()};
}
