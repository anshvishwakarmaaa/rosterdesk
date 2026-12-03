const Roster = (() => {
  const weekdays = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const shifts = ['AM','PM'];
  const days = month => Array.from({length:new Date(+month.slice(0,4),+month.slice(5),0).getDate()},(_,i)=>month+'-'+String(i+1).padStart(2,'0'));
  const weekday = date => new Date(date+'T12:00:00Z').getUTCDay();
  function seed(month) {
    const brands = 'Aster|Bramble|Cove|Dune|Ember|Fern|Grove|Halo|Indigo|Juniper|Kite|Linden|Moss|North|Olive|Pebble|Quartz|Reed|Sable|Tide|Umber|Vale|Willow|Yarrow|Zephyr'.split('|');
    const names='Asha Rao|Ben Cole|Cara Roy|Dev Shah|Emma Bell|Farah Ali|Gia Das|Hari Sen|Isha Jain|Jai Sethi|Kira Ray|Leo Hart|Maya Bose|Neil Roy|Omar Khan|Pia Gill|Quinn Lee|Ria Paul|Sara Kim|Tara Rao|Uma Shah|Vik Iyer|Wren Hall|Xavi Cruz|Yara Noor|Zoe West|Arun Pal|Bea Kent|Cleo Fox|Dan Reed'.split('|');
    const pods=['Cedar','Coast','Summit'];
    const staff=names.map((name,i)=>({id:'e'+i,name,pod:pods[i%3],off:i<20?0:(i%7),prefer:-1,skills:[]}));
    const rules=[];
    brands.forEach((brand,i)=>{
      const team=i<20?[i]:[20+2*(i-20),21+2*(i-20)];
      ['Customer support',i%2?'Retention':'Cart recovery'].forEach((process,j)=>{
        const id='r'+rules.length;
        const calendar=i===0&&j===0?'Every day':['Sun & holidays off','Holidays off','Every day'][(i+j)%3];
        rules.push({id,brand,process,shift:shifts[j],calendar,min:i===24&&j===0?2:1,specialDay:-1,specialMin:1});
        staff[team[j%team.length]].skills.push(id);
        if(i>=23&&j===0)staff[team[1]].skills.push(id);
      });
    });
    staff[21].skills.push('r0');
    return {staff,rules,leads:Object.fromEntries(pods.map((p,i)=>[p,staff[i].id])),holidays:[month+'-25'],absence:{},manual:{},generated:{}};
  }
  function need(db,r,d){
    const w=weekday(d);
    if(r.calendar!=='Every day'&&db.holidays.includes(d))return 0;
    if(r.calendar==='Sun & holidays off'&&w===0)return 0;
    return w===r.specialDay?r.specialMin:r.min;
  }
  const away=(db,e,d)=>db.absence[d+'|'+e.id]||(weekday(d)===e.off?'Weekly off':'');
  const key=(date,r)=>date+'|'+r.id;
  function generate(db,date){
    const result={};
    for(const shift of shifts){
      const match=new Map(),slots=[];
      const rules=db.rules.filter(r=>r.shift===shift);
      const reserved=new Set(rules.flatMap(r=>db.manual[key(date,r)]||[]));
      for(const r of rules){
        const k=key(date,r);
        if(Object.hasOwn(db.manual,k))continue;
        result[k]=[];
        const candidates=db.staff.filter(e=>e.skills.includes(r.id)&&!away(db,e,date)&&!reserved.has(e.id))
          .sort((a,b)=>Number(a.prefer===weekday(date))-Number(b.prefer===weekday(date))||a.skills.length-b.skills.length);
        for(let n=0;n<need(db,r,date);n++)slots.push({k,candidates});
      }
      function assign(slot,seen){
        for(const e of slot.candidates){
          if(seen.has(e.id))continue;
          seen.add(e.id);
          if(!match.has(e.id)||assign(match.get(e.id),seen)){match.set(e.id,slot);return true;}
        }
        return false;
      }
      slots.sort((a,b)=>a.candidates.length-b.candidates.length).forEach(s=>assign(s,new Set()));
      for(const [id,s] of match)result[s.k].push(id);
    }
    Object.assign(db.generated,result);
  }
  function inspect(db,date){
    const occupied=new Map();
    const rows=db.rules.map(r=>{
      const k=key(date,r),ids=db.manual[k]??db.generated[k]??[];
      ids.forEach(id=>{const slot=r.shift+id;occupied.set(slot,(occupied.get(slot)||0)+1)});
      return {r,ids,date,required:need(db,r,date),issues:[],warnings:[]};
    });
    for(const row of rows){
      let valid=0;
      for(const id of row.ids){
        const e=db.staff.find(e=>e.id===id);
        const reason=!e?'Unknown employee':!e.skills.includes(row.r.id)?'Allocation removed':away(db,e,date)|| (occupied.get(row.r.shift+id)>1?'Overlapping assignment':'');
        if(reason)row.issues.push((e?.name||id)+' · '+reason);
        else {valid++;if(e.prefer===weekday(date))row.warnings.push(e.name+' prefers this day off');}
      }
      row.covered=Math.min(valid,row.required);
      if(valid<row.required)row.issues.push((row.required-valid)+' more needed');
      if(!row.required&&row.ids.length)row.issues.push('Scheduled on a closed day');
    }
    return rows;
  }
  return {seed,days,weekday,weekdays,shifts,generate,inspect,need,away,key};
})();
if(typeof module!=='undefined')module.exports=Roster;
