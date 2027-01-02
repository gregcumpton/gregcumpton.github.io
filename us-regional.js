'use strict';
const $=id=>document.getElementById(id),mn=region==='MN',me=region==='ME',oh=region==='OH';
const num=n=>n.toLocaleString('en-US'),pct=v=>(100*v).toFixed(1)+'%',money=v=>'$'+num(v),escapeText=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const defaults={MN:['Normandale Community College','All awards','2023','DEED GEO'],OH:['Cuyahoga Community College District',"Associate's degree",'2020','Ohio ERC'],ME:['Southern Maine Community College','All awards','2015-2017','MaineEARNS']};
const [campus,degree,cohort,provider]=defaults[region];
let db,first=true;
const query=new URLSearchParams(location.search);
let changes=[];
function recordChange(id,wanted,shown){
 if(wanted&&wanted!==shown)changes.push((id==='year'?'Cohort':id.charAt(0).toUpperCase()+id.slice(1))+' changed to '+shown+' because the requested selection is unavailable.');
}
function reportChange(){
 const box=$('status');box.textContent=changes.join(' ');changes=[];
}
function fill(id,items,fallback){
 const select=$(id),wanted=first?query.get(id):select.value;
 select.replaceChildren(...items.map(v=>new Option(v,v)));
 select.value=items.includes(wanted)?wanted:items.includes(fallback)?fallback:items[0];
 recordChange(id,wanted,select.value);return select.value
}
function update(){
 const college=$('college').value,awards=db[college],a=fill('award',Object.keys(awards).sort(),degree),fields=awards[a];
 const names=Object.keys(fields).sort(),preferred=me?'All programs':names.find(x=>/ · (5138|51\.38)$/.test(x))||names.find(x=>Object.values(fields[x]).some(ts=>Object.values(ts).some(r=>r[2]>0)));
 const f=fill('program',names,preferred),years=Object.keys(fields[f]).sort().reverse(),y=fill('year',years,cohort);
 first=false;
 const series=fields[f][y],url=new URL(location.href);
 for(const id of ['college','award','program','year'])url.searchParams.set(id,$(id).value);
 history.replaceState(null,'',url);
 const endpoint=mn?8:10;
 const periods=['Q1','Q2','Q3','Q4',...Array.from({length:endpoint},(_,i)=>'Year '+(i+1))];
 const labels=[me?'Any Maine wages':mn?'Minnesota wage match':'Ohio wage match',oh?'Median annualized pay':me?'Median pay · qualifying wages':'Median annual pay',...(mn?['Median hourly pay']:[])];
 const cells=periods.map((label,i)=>{
  const t=i-3,r=series[t],g=r?.[0],e=r?.[1],pay=r?.[2]??null;
  let rate=null;
  if(mn&&t===2&&r)rate=r[4];
  if(!mn&&r)rate=g>0&&e>=0&&e<=g?e/g:-1;
  return {label,t,r,values:[rate,pay,...(mn?[r?.[3]??null]:[])]}
 });
 $('heading').textContent=college+' · '+y;
 $('base').textContent=a+' · '+f+'. '+(me?'Work includes any Maine wage match. Median pay covers only those meeting the full-time wage threshold. Year 1 starts in quarter 3.':oh?'Employment is the share found working in Ohio in the indicated quarter. Median quarterly pay is multiplied by four.':'Employment and annual median pay refer to Minnesota wage records. Hourly medians cover the first three months of each year shown.');
 const val=(v,j)=>v==null?'—':v<0?(oh?'Unavailable':mn?'N/A*':'Withheld'):j===0?pct(v):j===2?'$'+v.toFixed(2):money(v);
 $('track').innerHTML='<table><thead><tr><th>'+provider+'</th>'+periods.map(p=>'<th>'+p+'</th>').join('')+'</tr></thead><tbody>'+labels.map((l,j)=>'<tr><th scope="row">'+l+'</th>'+cells.map((c,i)=>{let v=c.values[j];return '<td><button data-i="'+i+'" data-j="'+j+'" class="'+(v==null||v<0?'gap':'')+'" aria-label="'+l+' '+c.label+' '+val(v,j)+'">'+val(v,j)+'</button></td>'}).join('')+'</tr>').join('')+'</tbody></table>';
 const track=$('track');track.scrollLeft=0;
 const start=track.querySelector(mn?'td:nth-child(7)':'td:nth-child(6)');
 track.scrollLeft=start.getBoundingClientRect().left-track.querySelector('td').getBoundingClientRect().left;
 $('instruction').textContent='Select any value or gap for the source definition. Scroll left for earlier quarters and right for later years. '+(mn?'N/A* marks a cell the state does not report numerically.':'');
 const context=$('context');context.textContent='';
 if(me&&series[1]&&series[1][1]>=0&&series[1][3]>=0){
  const [all,found,,qual]=series[1];
  context.textContent='Year 1 · '+num(found)+' of '+num(all)+' graduates had Maine wages. '+num(qual)+' met the wage threshold. That leaves '+num(found-qual)+' with recorded wages below the threshold. A graduate can contribute more than one qualifying credential to the median.';
 }
 if(mn&&series[2]){
  const [g,e,w,h,rate,school,unknown]=series[2];
  if([rate,school,unknown].every(x=>x>=0))context.textContent='Year 2 · '+pct(rate)+' had Minnesota wages, '+pct(school)+' continued in Minnesota education without a wage match and '+pct(unknown)+' had an unknown employment outcome. Percentages may differ from 100% due to rounding.';
 }
 $('note').replaceChildren();
 track.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  track.querySelectorAll('button').forEach(o=>o.setAttribute('aria-pressed',o===b));
  const c=cells[+b.dataset.i],j=+b.dataset.j,v=c.values[j],r=c.r;
  let reason='';
  if(c.t<1)reason='The source does not publish a separate figure in this column. '+(oh?'The Year 1 observation uses quarter 4 and annualizes its pay.':me?'The first annual window starts in quarter 3.':'The hourly series begins in the second year.');
  else if(v==null)reason=mn?(j===0?'The state employment status table reports the second year only.':j===2?'This hourly window is outside the published periods or unavailable for this cohort.':'No annual median is available here for this year and cohort.'):'There is no matching row for this follow-up in the source release. The cohort may not have reached this period when the file was released.';
  else if(v<0)reason=oh?'The workbook has no usable number here. Small groups or insufficient follow-up can prevent publication.':mn?'The state marked this value unavailable. Small groups may be protected.':'Maine masks small groups. A protected count or median cannot be treated as zero.';
  else if(!j)reason=(Number.isFinite(r[1])&&r[1]>=0&&r[0]>0?num(r[1])+' of '+num(r[0])+' graduates matched. ':'')+(me?'Any covered Maine wages during quarters '+(4*c.t-1)+'–'+(4*c.t+2)+'.':oh?'Ohio wage match in quarter '+(4*c.t)+' after completion.':'Share with Minnesota wages in the second year after graduation.');
  else if(me)reason='Median wages for quarters '+(4*c.t-1)+'–'+(4*c.t+2)+' among those who meet Maine’s full-time wage threshold. '+(r[3]>0?num(r[3])+' graduates met that threshold.':'')+' The median is calculated by credential.';
  else if(oh)reason='Median earnings in quarter '+(c.t*4)+' multiplied by four, with the publisher’s inflation adjustment. Actual pay over the full year may differ.';
  else reason=j===2?'Median hourly wage in the first three months of this year.':'Annual median wages published by Minnesota DEED for this year.';
  $('note').textContent=provider+' · '+labels[j]+' · '+c.label+' · '+val(v,j)+' — '+reason+(v==null?' A local linkage could test additional periods with permission and sufficient follow-up.':'');
 };
 $('extension').textContent=(oh?'A local study could compare the single-quarter projection with pay actually recorded over four quarters.':me?'A local study could start immediately after graduation and compare all matched workers with the full-time wage group.':'A local study could follow the same graduates quarter by quarter and show employment alongside pay beyond the second year.')+' This would require state and college approval, data access, funding and privacy review. Older cohorts depend on record retention. Protected cells would remain subject to disclosure rules. No Texas EOS data are used.';
 const has=x=>x!=null&&x>=0;
 $('audit').textContent=periods.length+' periods displayed. '+labels.map((l,j)=>l+' available in '+cells.filter(c=>has(c.values[j])).length).join(' · ')+'. Both employment and '+(oh?'annualized':'annual')+' pay appear in '+cells.filter(c=>c.values.slice(0,2).every(has)).length+' periods. This count includes gaps outside the source’s reporting window.';
 $('save').onclick=()=>{
 const rows=[['Source','College','Award','Program','Cohort','Period',...labels,'Basis','Source notes'],...cells.map(c=>[provider,college,a,f,y,c.label,...c.values.map(val),$('base').textContent,$('context').textContent])];
 const blob=new Blob([rows.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=region+'-outcomes-'+y+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
 };
 reportChange();federal(college,false)
}
async function init(){
 const tag=document.createElement('script');tag.src='us-'+region.toLowerCase()+'.js';
 await new Promise((resolve,reject)=>{tag.onload=resolve;tag.onerror=reject;document.head.append(tag)});
 const stream=new Blob([Uint8Array.from(atob(window.payload),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'));
 db=await new Response(stream).json();window.payload=null;
 fill('college',Object.keys(db).sort(),campus);$('results').hidden=false;update();
 for(const id of ['college','award','program','year'])$(id).onchange=update;
 $('extend').onchange=()=>{$('extension').hidden=!$('extend').checked};

}
init().catch(e=>{$('status').textContent='Data could not load. Try a current browser or follow the source link under How to read these results.';console.error(e)});
function federal(s,non){
 const ids=links[region+s],box=$('fed');box.innerHTML='';if(!ids||non){box.innerHTML='<h2>Federal coverage</h2><p>'+(non?'Noncredit enrollment is a separate population. Switch to credit for federal degree and certificate information.':'Choose an individual college to explore federal evidence. Campus estimates cannot be averaged to get a statewide median.')+'</p>';return}
 box.innerHTML='<div class="k">A second perspective</div><h2>Federal evidence for this college</h2><p>These sources use their own cohorts and award categories. Only the college selection carries over.</p>';
 const degree={1:'Undergraduate certificate',2:'Associate',3:'Bachelor'},aw={20:'Short certificates (under 12 semester credits or equivalent)',21:'Certificates (12 to under 30 semester credits or equivalent)',2:'Certificates (1 to under 2 years)',3:'Associate degrees',4:'Certificates (2 to under 4 years)',5:'Bachelor’s degrees'};
 for(const id of ids){
 let d=units[id],items=d.sc.map(r=>[r[0]+' · '+r[1]+' · '+degree[r[2]],r]).sort((a,b)=>a[0].localeCompare(b[0]));
 let div=document.createElement('div');box.append(div);div.innerHTML='<h3>'+escapeText(d.name)+'</h3><p><a href="https://nces.ed.gov/ipeds/datacenter/data/C2024_A.zip">IPEDS 2023–24</a> · UNITID '+id+' · First-major awards across all fields. One person can earn several awards.</p><ul>'+Object.entries(d.counts).map(([k,v])=>'<li>'+aw[k]+' · <b>'+num(v)+'</b></li>').join('')+'</ul>';
 if(!items.length)continue;
 const label=document.createElement('label'),sel=document.createElement('select'),out=document.createElement('p');label.textContent='College Scorecard field and credential';label.append(sel);div.append(label,out);
 items.forEach(([l],i)=>sel.add(new Option(l,i)));sel.selectedIndex=Math.max(0,items.findIndex(([l,r])=>r.slice(3).some(v=>v>0)));
 sel.onchange=()=>{let r=items[+sel.value][1];out.innerHTML=['Year 1 (2021–22)','Year 4 (2018–19)','Year 5 (2017–18)','Year 7 (2015–16)'].map((l,i)=>l+' · <b>'+(r[i+3]==null?'Unavailable':r[i+3]<0?'Withheld':money(r[i+3]))+'</b>').join('<br>')};sel.onchange()
 }
 box.insertAdjacentHTML('beforeend','<p class="muted"><a href="https://collegescorecard.ed.gov/data/">College Scorecard</a> · October 2026 field file. Median earnings for working, non-enrolled federal aid recipients. Each horizon uses a different pair of completion years shown in parentheses. Do not interpret these as pay growth for one class.</p>');
 if(ps[s]?.length){
 let d=document.createElement('details');box.append(d);d.innerHTML='<summary>Census PSEO · cross-state earnings by award</summary><p>Median annual earnings of graduates meeting Census work and earnings thresholds. Years start in January after graduation. All fields pooled within each award, in 2023 dollars. A dash means no usable estimate in this file. A later period may be unpublished or protected.</p><div class="scroll"><table><tr><th>Credential</th><th>Classes</th><th>Year 1</th><th>Year 5</th><th>Year 10</th></tr>'+ps[s].map(([a,y,n,...w])=>'<tr><td>'+({'01':'Certificate under 1 year','02':'Certificate 1 to under 2 years','03':'Associate','04':'Certificate 2 to under 4 years','05':'Bachelor'})[a]+'</td><td>'+y+'–'+(y+n-1)+'</td>'+w.map(v=>'<td>'+(v==null?'—':money(v))+'</td>').join('')+'</tr>').join('')+'</table></div><a href="https://lehd.ces.census.gov/data/pseo/latest_release/'+region.toLowerCase()+'/">Census files</a> · <a href="https://lehd.ces.census.gov/data/pseo_documentation.html">Definitions</a>'
 }
}
