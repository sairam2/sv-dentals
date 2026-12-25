const labels = new Map(Object.entries({
  "patient name":"name",patient:"name",name:"name","patient phone":"mobile","patient mobile":"mobile",
  mobile:"mobile",phone:"mobile",email:"email","patient email":"email",
  date:"date","visit date":"date","consultation date":"date",
  observation:"observations",observations:"observations",diagnosis:"diagnosis",
  medicine:"medicine",medication:"medicine",dose:"dose",dosage:"dose",
  frequency:"frequency",duration:"duration",note:"notes",notes:"notes"
}));

function validate(field,value){
  if(!value || value.length>512 || /[?\uFFFD\u0000-\u001F]|^(?:n\/a|unknown|unreadable|illegible|-+)$/i.test(value)) return null;
  if(field==="mobile" && !/^(?:\+?91)?\d{10}$/.test(value.replace(/[ ()-]/g,""))) return null;
  if(field==="email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return null;
  if(field==="name" && (!/^[\p{L}\p{M} .'-]+$/u.test(value) || /^(dr\.?\s|doctor\b)|clinic|hospital/i.test(value))) return null;
  if(field==="date"){
    const parts=/^(\d{1,2})[ /.-]([a-z]{3,9}|\d{1,2})[ /.-](\d{4})$/i.exec(value);
    if(!parts) return null;
    const month=Number(parts[2]) || ["january","february","march","april","may","june","july","august","september","october","november","december"]
      .findIndex(m=>parts[2].length>=3 && (m===parts[2].toLowerCase() || m.slice(0,3)===parts[2].toLowerCase()))+1;
    const d=new Date(Date.UTC(+parts[3],month-1,+parts[1]));
    if(d.getUTCFullYear()!==+parts[3] || d.getUTCMonth()!==month-1 || d.getUTCDate()!==+parts[1]) return null;
  }
  return value;
}

// Conservative labelled lines only. Keep the verbatim transcript separate.
export function parsePage(raw){
  if(typeof raw!=="string" || Buffer.byteLength(raw)>100000) throw Error("Invalid transcription");
  const patient={name:null,mobile:null,email:null};
  const entries=[], letterhead=[], uncertain=[];
  let inPatient=false, entry, medication;
  const seen=new Set();
  for(const line of raw.split(/\r?\n/)){
    if(/^\s*(clinic|hospital|doctor|dr\.|tel\b|address|website|www\.)/i.test(line) || /\b(?:clinic|hospital|dental centre)\s*$/i.test(line)){
      inPatient=false;
      if(letterhead.length<10) letterhead.push(line.trim().slice(0,512));
      continue;
    }
    if(/^\s*patient (details|information)\s*:?\s*$/i.test(line)){inPatient=true;continue;}
    const match=/^\s*([a-z ]{2,24}):\s*(.*)$/i.exec(line);
    if(!match) continue;
    const label=match[1].trim().toLowerCase(), key=labels.get(label);
    if(!key) continue;
    const value=validate(key,match[2].trim());
    if(Object.hasOwn(patient,key)){
      if(label.startsWith("patient") || (key==="name" && !letterhead.length && value)) inPatient=true;
      if(!inPatient){
        if(letterhead.length<10) letterhead.push(line.trim().slice(0,512));
        continue;
      }
      if(seen.has(key) && patient[key]!==value) patient[key]=null;
      else patient[key]=value;
      seen.add(key);
      if(!patient[key] && !uncertain.includes(key)) uncertain.push(key);
      continue;
    }
    inPatient=false;
    if(!entry || key==="date"){
      if(entries.length>=50) throw Error("Too many entries");
      entry={date:null,observations:null,diagnosis:null,notes:null,medicines:[],uncertain:[]};
      entries.push(entry);
      medication=null;
    }
    let target=entry;
    if(["medicine","dose","frequency","duration"].includes(key)){
      if(!medication || key==="medicine"){
        if(entry.medicines.length>=50) throw Error("Too many medicines");
        medication={medicine:null,dose:null,frequency:null,duration:null,uncertain:[]};
        entry.medicines.push(medication);
      }
      target=medication;
    }
    if(!value || target[key]!==null || target.uncertain.includes(key)){
      target[key]=null;
      if(!target.uncertain.includes(key)) target.uncertain.push(key);
    } else target[key]=value;
  }
  return {patient,uncertain,letterhead,entries,blank:!raw.trim()};
}
