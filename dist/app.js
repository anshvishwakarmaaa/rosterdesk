const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const monthInput=$('month'), today=new Date();
let month=today.getFullYear()+'-'+String(today.getMonth()+1).padStart(2,'0');
monthInput.value=month;
const storage='rosterdesk.1';
let db=JSON.parse(localStorage.getItem(storage)||'null')||Roster.seed(month);
let tab='Roster',brand='',pod='',process='',employee='',onlyIssues=false,personView=false,saveForm;
const tabs=['Roster','Conflicts','Team','Coverage rules','Availability'];
const unique=xs=>[...new Set(xs)].sort();
const options=(xs,current)=>xs.map(([v,t])=>'<option value="'+esc(v)+'" '+(String(current)===String(v)?'selected':'')+'>'+esc(t)+'</option>').join('');
const pairs=xs=>xs.map(x=>[x,x]);
const field=(label,html)=>'<label>'+esc(label)+html+'</label>';
const select=(id,xs,value)=>'<select id="'+id+'">'+options(xs,value)+'</select>';
const input=(id,v,type='text',extra='')=>'<input id="'+id+'" type="'+type+'" value="'+esc(v)+'" '+extra+'>';
const btn=(action,label,id='',date='',cl='')=>'<button data-action="'+action+'" data-id="'+esc(id)+'" data-date="'+esc(date)+'" class="'+cl+'">'+esc(label)+'</button>';
const name=id=>db.staff.find(e=>e.id===id)?.name||id;
const calendar=['Every day','Holidays off','Sun & holidays off'];
const dayOptions=[[-1,'None'],...Roster.weekdays.map((d,i)=>[i,d])];
const table=(heads,rows)=>'<table><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>';
const tr=cells=>'<tr>'+cells.map(c=>'<td>'+c+'</td>').join('')+'</tr>';
let version=null, pending=Promise.resolve(), stopped=false;
function persist(){
 if(version===null){localStorage.setItem(storage,JSON.stringify(db));return}
 const snapshot=JSON.stringify(db);
 pending=pending.then(async()=>{
   if(stopped)return;
   const res=await fetch('/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json'},body:'{"version":'+version+',"db":'+snapshot+'}'});
   if(!res.ok)throw Error(res.status===409?'Another manager saved changes.':'The shared save failed.');
   version=(await res.json()).version;
 }).catch(error=>{
   stopped=true;document.querySelector('main').inert=true;
   $('dialog').close();$('notice').textContent=error.message+' Reload to recover the latest saved roster.';
   alert($('notice').textContent);
 });
}
function ensureMonth(){let changed=false;for(const d of Roster.days(month))if(!db.rules.some(r=>Object.hasOwn(db.generated,Roster.key(d,r))||Object.hasOwn(db.manual,Roster.key(d,r)))){Roster.generate(db,d);changed=true}if(changed)persist()}
function render(){
 const dates=Roster.days(month), daily=dates.map(d=>Roster.inspect(db,d)),rows=daily.flat();
 const demand=rows.reduce((n,x)=>n+x.required,0),filled=rows.reduce((n,x)=>n+x.covered,0);
 const conflicts=rows.filter(x=>x.issues.length);
 $('metrics').innerHTML=[[db.staff.length,'Employees'],[unique(db.rules.map(r=>r.brand)).length,'Brands'],[(demand?Math.round(filled/demand*100):100)+'%','Monthly coverage'],[conflicts.length,'Assignments needing review']].map(([v,t])=>'<article><b>'+v+'</b><span>'+t+'</span></article>').join('');
 $('nav').innerHTML=tabs.map(t=>btn('tab',t,t,'',t===tab?'active':'')).join('');
 let filters='',body='';
 const rosterTab=tab==='Roster'||tab==='Conflicts';
 if(rosterTab){
   const filter=(id,label,xs,v)=>'<select aria-label="'+label+'" id="'+id+'">'+options([['','All '+label],...xs],v)+'</select>';
   filters=filter('brand','brands',pairs(unique(db.rules.map(r=>r.brand))),brand)+filter('process','processes',pairs(unique(db.rules.map(r=>r.process))),process)+filter('pod','pods',pairs(Object.keys(db.leads)),pod)+filter('employee','employees',db.staff.map(e=>[e.id,e.name]),employee);
   const people=db.staff.filter(e=>(!pod||e.pod===pod)&&(!employee||e.id===employee));
   const visible=db.rules.filter(r=>(!brand||r.brand===brand)&&(!process||r.process===process)&&(!(pod||employee)||people.some(e=>e.skills.includes(r.id))||rows.some(x=>x.r===r&&x.ids.some(id=>people.some(e=>e.id===id)))));
   if(tab==='Roster'){
     filters+=btn('view',personView?'Show coverage':'Show employee schedules');
     const headers=['Brand / process',...dates.map(d=>Roster.weekdays[Roster.weekday(d)]+' '+d.slice(-2))];
     if(personView||employee){
       headers[0]='Employee';
       body=table(headers,people.filter(e=>visible.some(r=>e.skills.includes(r.id))||rows.some(x=>visible.includes(x.r)&&x.ids.includes(e.id))).map(e=>tr([esc(e.name)+'<small>'+esc(e.pod)+'</small>',...daily.map((rs,i)=>{
         const work=rs.filter(x=>visible.includes(x.r)&&x.ids.includes(e.id)),off=Roster.away(db,e,dates[i]);
         return (off?'<strong>'+esc(off)+'</strong><br>':'')+(work.length?work.map(x=>btn('cell',x.r.brand+' · '+x.r.process+' '+x.r.shift,x.r.id,x.date,x.issues.length?'bad':'ok')).join('<br>'):off?'':db.holidays.includes(dates[i])?'Holiday':'Unscheduled');
       })])));
     }else body=table(headers,visible.map(r=>'<tr><td><b>'+esc(r.brand)+'</b><small>'+esc(r.process)+' · '+r.shift+'</small></td>'+daily.map(rs=>{
       const x=rs.find(x=>x.r===r);return '<td class="cell">'+btn('cell',x.required||x.ids.length?x.covered+'/'+x.required:'—',r.id,x.date,x.issues.length?'bad':x.warnings.length?'warn':x.required?'ok':'closed')+'</td>';
     }).join('')+'</tr>'));
   }else{
     const issues=rows.filter(x=>visible.includes(x.r)&&(x.issues.length||x.warnings.length));
     body=issues.length?table(['Date','Brand / process','Shift','Reason',''],issues.map(x=>tr([x.date,esc(x.r.brand+' · '+x.r.process),x.r.shift,esc([...x.issues,...x.warnings].join(' / ')),btn('cell','Review',x.r.id,x.date)]))):'<p class="empty">No conflicts for these filters.</p>';
   }
 }else if(tab==='Team'){
   filters=btn('staff','Add employee')+btn('lead','Manage pod lead');
   body=table(['Employee','Pod','Pod lead','Weekly off','Eligible assignments',''],db.staff.map(e=>tr([esc(e.name),esc(e.pod),esc(name(db.leads[e.pod])),Roster.weekdays[e.off]||'None',e.skills.length,btn('staff','Edit',e.id)])));
 }else if(tab==='Coverage rules'){
   filters=btn('rule','Add coverage rule');
   body=table(['Brand','Process','Shift','Calendar','Minimum','Day override',''],db.rules.map(r=>tr([esc(r.brand),esc(r.process),r.shift,esc(r.calendar),r.min,r.specialDay<0?'—':Roster.weekdays[r.specialDay]+' · '+r.specialMin,btn('rule','Edit',r.id)])));
 }else{
   filters=btn('leave','Record absence')+btn('holiday','Add public holiday');
   const entries=[...db.holidays.map(d=>[d,'All staff','Public holiday','holiday']),...Object.entries(db.absence).map(([k,v])=>[k.slice(0,10),name(k.slice(11)),v,k])].filter(x=>x[0].startsWith(month)).sort((a,b)=>a[0].localeCompare(b[0]));
   body=entries.length?table(['Date','Employee','Type',''],entries.map(([d,n,v,k])=>tr([d,esc(n),esc(v),btn('remove','Remove',k,d)]))):'<p class="empty">No recorded absences or holidays this month.</p>';
 }
 $('filters').innerHTML=filters;$('content').innerHTML=body;
}
function dialog(title,html,onSave){
 $('title').textContent=title;$('fields').innerHTML=html;saveForm=onSave;$('dialog').showModal();
}
function checks(items,selected){return '<div class="choices">'+items.map(([id,t])=>'<label><input type="checkbox" name="choice" value="'+esc(id)+'" '+(selected.includes(id)?'checked':'')+'> '+esc(t)+'</label>').join('')+'</div>'}
const chosen=()=>Array.from(document.querySelectorAll('#fields input:checked'),x=>x.value);
const val=id=>$(id).value.trim();
const newId=()=>crypto.randomUUID();
function action(a,id,date){
 if(a==='tab'){tab=id;render();return}
 if(a==='view'){personView=!personView;if(!personView)employee='';render();return}
 if(a==='cell'){
   const x=Roster.inspect(db,date).find(x=>x.r.id===id),k=Roster.key(date,x.r);
   const eligible=db.staff.filter(e=>e.skills.includes(id)||x.ids.includes(e.id));
   dialog(x.r.brand+' · '+x.r.process,'<p>'+date+' · '+x.r.shift+' · '+x.covered+' of '+x.required+' covered</p><p>'+esc([...x.issues,...x.warnings].join(' / '))+'</p>'+checks(eligible.map(e=>[e.id,e.name+(Roster.away(db,e,date)?' · '+Roster.away(db,e,date):'')]),x.ids)+field('Return this shift to automatic planning','<input type="checkbox" id="auto">'),()=>{if($('auto').checked){delete db.manual[k];Roster.generate(db,date)}else db.manual[k]=chosen()});
 }else if(a==='staff'){
   const e=db.staff.find(e=>e.id===id)||{id:newId(),name:'',pod:Object.keys(db.leads)[0],off:0,prefer:-1,skills:[]};
   dialog(id?'Edit employee':'Add employee',field('Name',input('ename',e.name,'text','required pattern=".*\\S.*"'))+field('Pod',select('epod',pairs(Object.keys(db.leads)),e.pod))+field('Fixed weekly off',select('off',dayOptions,e.off))+field('Preferred day off',select('pref',dayOptions,e.prefer))+'Eligible assignments'+checks(db.rules.map(r=>[r.id,r.brand+' · '+r.process+' · '+r.shift]),e.skills),()=>{Object.assign(e,{name:val('ename'),pod:val('epod'),off:+val('off'),prefer:+val('pref'),skills:chosen()});if(!id)db.staff.push(e)});
 }else if(a==='lead'){
   dialog('Manage pod lead',field('Pod name',input('pname','','text','required list="pods"'))+'<datalist id="pods">'+Object.keys(db.leads).map(p=>'<option>'+esc(p)+'</option>').join('')+'</datalist>'+field('Lead',select('leader',db.staff.map(e=>[e.id,e.name]),'')),()=>{db.leads[val('pname')]=val('leader')});
 }else if(a==='rule'){
   const r=db.rules.find(r=>r.id===id)||{id:newId(),brand:'',process:'',shift:'AM',calendar:calendar[0],min:1,specialDay:-1,specialMin:1};
   const number=(i,n)=>input(i,n,'number','min="0" max="99" required');
   dialog('Coverage rule',field('Brand',input('br',r.brand,'text','required'))+field('Process',input('pr',r.process,'text','required'))+field('Shift',select('sh',pairs(Roster.shifts),r.shift))+field('Operating calendar',select('cal',pairs(calendar),r.calendar))+field('Minimum staff',number('min',r.min))+field('Override weekday',select('w',dayOptions,r.specialDay))+field('Minimum on override day',number('wmin',r.specialMin)),()=>{Object.assign(r,{brand:val('br'),process:val('pr'),shift:val('sh'),calendar:val('cal'),min:+val('min'),specialDay:+val('w'),specialMin:+val('wmin')});if(!id)db.rules.push(r)});
 }else if(a==='leave'||a==='holiday'){
   const leave=a==='leave';
   dialog(leave?'Record absence':'Add public holiday',field('Date',input('when',month+'-01','date','required'))+(leave?field('Employee',select('who',db.staff.map(e=>[e.id,e.name]),''))+field('Reason',select('reason',pairs(['Planned leave','Comp-off','Unavailable']),'')):''),()=>{const d=val('when');if(leave)db.absence[d+'|'+val('who')]=val('reason');else if(!db.holidays.includes(d))db.holidays.push(d);month=d.slice(0,7);monthInput.value=month;ensureMonth()});
 }else if(a==='remove'){
   if(id==='holiday')db.holidays=db.holidays.filter(d=>d!==date);else delete db.absence[id];persist();render()
 }
}
document.addEventListener('click',event=>{const b=event.target.closest('[data-action]');if(b)action(b.dataset.action,b.dataset.id,b.dataset.date)});
$('filters').onchange=e=>{const v=e.target.value;switch(e.target.id){case 'brand':brand=v;break;case 'process':process=v;break;case 'pod':pod=v;break;case 'employee':employee=v;break;}render()};
$('form').onsubmit=e=>{e.preventDefault();saveForm();persist();$('dialog').close();render();$('notice').textContent='Changes saved. Coverage has been revalidated.'};
$('cancel').onclick=()=>$('dialog').close();
monthInput.onchange=()=>{if(!monthInput.value)return;month=monthInput.value;ensureMonth();render()};
$('generate').onclick=()=>{Roster.days(month).forEach(d=>Roster.generate(db,d));persist();render();$('notice').textContent='Roster generated. Manual assignments preserved.'};
async function start(){
 if(location.protocol!=='file:'){
   const response=await fetch('/api/workspace');
   if(response.ok&&response.headers.get('content-type')?.includes('application/json')){
     const saved=await response.json();version=saved.version;db=saved.db||Roster.seed(month);
   }else if(!response.ok&&response.status!==404)throw Error('Workspace unavailable');
 }
 ensureMonth();render();
 $('notice').textContent=version===null?'Demo workspace · Changes are saved in this browser.':'Shared workspace · Changes are saved on the server.';
}
start().catch(()=>{$('notice').textContent='Could not load the workspace. Reload to retry.'});
