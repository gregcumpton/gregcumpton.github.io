'use strict';
const $=id=>document.getElementById(id),nc=region==='NC',num=v=>v.toLocaleString('en-US'),money=v=>'$'+num(v),pct=v=>(100*v).toFixed(1)+'%',escapeText=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const cache={},param=new URLSearchParams(location.search);
let loadId=0,current,first=true;
let changes=[];
function recordChange(id,wanted,shown){
 if(wanted&&wanted!==shown)changes.push((id==='year'?'Cohort':id.charAt(0).toUpperCase()+id.slice(1))+' changed to '+shown+' because the requested selection is unavailable.');
}
function reportChange(){
 const box=$('status');box.textContent=changes.join(' ');changes=[];
}
function fill(id,values,prefer){
 const sel=$(id),v=values.includes(prefer)?prefer:values.includes(sel.value)?sel.value:values[0];
 recordChange(id,first?param.get(id):sel.value,v);sel.replaceChildren(...values.map(x=>new Option(x==='2020-2024'?'2020–24 pooled':x,x)));sel.value=v;return v
}
function source(k){
 if(!cache[k])cache[k]=new Promise((resolve,reject)=>{
 const tag=document.createElement('script');tag.src='us-'+k+'.js';tag.onerror=reject;
 tag.onload=async()=>{try{let b=Uint8Array.from(atob(window.payload),ch=>ch.charCodeAt(0));window.payload=null;
 let stream=new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'));
 resolve(await new Response(stream).json())}catch(e){reject(e)}};document.head.append(tag)});
 return cache[k]
}
async function load(){
 const n=++loadId;
 $('results').hidden=true;$('status').textContent='Loading public records…';
 try{
 const mode=nc?'nc':$('mode').value;
 const set=await source(nc?'nc'+parts[$('college').value]:mode);if(n!==loadId)return;
 if(!nc)fill('college',Object.keys(set).sort(),first?param.get('college')||'Kirkwood Community College':null);
 current=set[$('college').value];$('results').hidden=false;update();first=false;$('results').hidden=false
 }catch(e){if(n===loadId){$('status').textContent='Could not open these data. Reload in a current browser or follow the source link under How to read these results.';console.error(e)}}
}
function update(){
 const college=$('college').value,non=!nc&&$('mode').value==='non',get=id=>first?param.get(id):null;
 const a=fill('award',Object.keys(current).sort((a,b)=>a==='All awards'?-1:b==='All awards'?1:a.localeCompare(b)),get('award'));
 const f=fill('program',Object.keys(current[a]).sort((a,b)=>a==='All programs'?-1:b==='All programs'?1:a.localeCompare(b)),get('program'));
 const years=Object.keys(current[a][f]).sort().reverse(),y=fill('year',years,get('year')||(first&&years.includes('2020')?'2020':null));
 const series=current[a][f][y],keys=Object.keys(series),src=nc?'NC TOWER':non?'Iowa noncredit':'Iowa credit';
 const url=new URL(location.href);for(const id of ['mode','college','award','program','year'])if($(id))url.searchParams.set(id,$(id).value);
 history.replaceState(null,'',url);
 $('heading').textContent=college+' · '+(y==='2020-2024'?'2020–24 pooled':y);
 $('base').textContent=(non?'Employment among noncredit participants and median quarterly pay among those matched. Periods are relative to enrollment.':nc?'Graduates with covered work in North Carolina and their median annual wages. Each year covers four quarters after graduation.':'Employment among those without an enrollment match and median annual pay among those with reported wages. The eligible group can change each year.')+' '+a+' · '+f+'.';
 const periods=non?['Before','During','After']:['Q1','Q2','Q3','Q4',...Array.from({length:Math.max(10,...keys.map(Number))},(_,i)=>'Year '+(i+1))];
 const cells=periods.map((label,i)=>{
 let t=non?i+1:i-3,r=series[t],rate=null,pay=null;
 if(r){rate=nc?(r[0]>0&&r[1]>=0?r[1]/r[0]:-1):r[3];pay=r[2];if(rate>1||r[0]>=0&&r[1]>r[0])rate=-2}
 return {label,t,r,rate,pay}
 });
 const value=(v,j)=>v===null?'—':v===-2?'Check source':v<0?'Withheld':j===0?pct(v):money(v);
 const labels=[nc?'NC wage match':non?'Employment':'Employment among non-enrolled',non?'Median quarterly pay':'Median annual pay'];
 $('track').innerHTML='<table><thead><tr><th>'+src+'</th>'+periods.map(p=>'<th>'+p+'</th>').join('')+'</tr></thead><tbody>'+labels.map((l,j)=>'<tr><th scope="row">'+l+'</th>'+cells.map((c,i)=>{let v=j?c.pay:c.rate;return '<td><button data-i="'+i+'" data-j="'+j+'" class="'+(v===null||v<0?'gap':'')+'" aria-label="'+l+' '+c.label+' '+value(v,j)+'">'+value(v,j)+'</button></td>'}).join('')+'</tr>').join('')+'</tbody></table>';
 $('track').scrollLeft=0; $('track').scrollLeft=non?0:Math.max(0,$('track').querySelector('td:nth-child(6)').getBoundingClientRect().left-$('track').querySelector('td').getBoundingClientRect().left);
 $('instruction').textContent=src+' · Published dollars. Select a value, dash or withheld cell for its definition. '+(non?'':'Scroll left for quarters and right for later years.');
 if(cells.some(c=>c.rate===-2))$('instruction').textContent+=' Check source means the published match count exceeds the eligible count. Employment is excluded. Interpret pay with caution.';
 $('note').replaceChildren();
 $('track').onclick=e=>{let b=e.target.closest('button');if(!b)return;let c=cells[b.dataset.i],j=+b.dataset.j,v=j?c.pay:c.rate,r=c.r;
 $('track').querySelectorAll('button').forEach(o=>o.setAttribute('aria-pressed',o===b));
 let reason=!r?(c.t<1?'This table gives annual outcomes only. A quarterly match requires separate records.':y==='2020-2024'?'The pooled credit table reports the first year only. Select an individual class where available.':c.t>Math.max(...keys.map(Number))?'This period extends beyond the follow-up published for this selection.':'No row was published for this period.') :v===-2?'The source lists more matches than eligible people. The percentage is excluded pending clarification.':v<0?'The publisher withheld a required value. Small cells and related cells may be protected. No number is inferred.':(j?'Median pay among matched workers. ':'Share with a wage match. ')+(c.rate===-2?'Employment counts conflict in this row.':r[1]>=0&&r[0]>0?num(r[1])+' matched out of '+num(r[0])+(nc?' graduates.':non?' participants.':' without an enrollment match from '+num(r[4])+' in the cohort.'):'Counts unavailable.');
 $('note').textContent=src+' · '+labels[j]+' · '+c.label+' · '+value(v,j)+' — '+reason+(v===null?' A local study could test this window once records are available.':'')};
 $('extension').textContent='A local partner could request quarterly matches and longer follow-up, including earlier cohorts if records are retained. This would require college and workforce agency agreements, funding and privacy review. Suppression would still apply. Texas EOS does not supply these data.';
 let count=k=>cells.filter(c=>c[k]!=null&&c[k]>=0).length;
 $('audit').textContent=periods.length+' periods shown. Employment available in '+count('rate')+', pay in '+count('pay')+', both in '+cells.filter(c=>c.rate!=null&&c.rate>=0&&c.pay!=null&&c.pay>=0).length+'. Coverage refers to this selection only. Dashes include periods outside the published range.';
 $('save').onclick=()=>{let csv=[[ 'Source','College','Pathway','Award','Program','Cohort','Period','Employment',labels[1],'Matched','Eligible population','Basis','Quality note'],...cells.map(c=>[src,college,nc?'Credential completers':non?'Noncredit':'Credit',a,f,y,c.label,value(c.rate,0),value(c.pay,1),...[1,0].map(j=>!c.r||c.rate===-2?'':c.r[j]<0?'Withheld':c.r[j]),$('base').textContent,c.rate===-2?'Employment excluded because matches exceed eligible count. Pay is as published.':''])].map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n');let b=document.createElement('a');b.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));b.download=region+'-outcomes-'+y+'.csv';b.click();setTimeout(()=>URL.revokeObjectURL(b.href),5000)};
 reportChange();federal(college,non)
}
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
 let d=document.createElement('details');box.append(d);d.innerHTML='<summary>Census PSEO · cross-state earnings by award</summary><p>Median annual earnings of graduates meeting Census work and earnings thresholds. Years start in January after graduation. All fields pooled within each award, in 2023 dollars. A dash means no usable estimate in this file. A later period may be unpublished or protected.</p><div class="scroll"><table><tr><th>Credential</th><th>Classes</th><th>Year 1</th><th>Year 5</th><th>Year 10</th></tr>'+ps[s].map(([a,y,n,...w])=>'<tr><td>'+({'01':'Certificate under 1 year','02':'Certificate 1 to under 2 years','03':'Associate','04':'Certificate 2 to under 4 years','05':'Bachelor'})[a]+'</td><td>'+y+'–'+(y+n-1)+'</td>'+w.map(v=>'<td>'+(v==null?'—':money(v))+'</td>').join('')+'</tr>').join('')+'</table></div><a href="https://lehd.ces.census.gov/data/pseo/latest_release/ia/">Iowa files</a> · <a href="https://lehd.ces.census.gov/data/pseo_documentation.html">Definitions</a>'
 }else if(nc)box.insertAdjacentHTML('beforeend','<p>The <a href="https://lehd.ces.census.gov/data/pseo/latest_release/nc/">North Carolina Census PSEO file</a> lists university partners. No university estimate replaces a community college result here.</p>')
}
if(nc)fill('college',Object.keys(parts),param.get('college')||'Wake Technical Community College');
else {if(param.get('mode')==='non')$('mode').value='non';$('mode').onchange=load}
$('college').onchange=load;for(const id of ['award','program','year'])$(id).onchange=()=>{if(!$('results').hidden)update()};
$('extend').onchange=()=>{$('extension').hidden=!$('extend').checked};load();
