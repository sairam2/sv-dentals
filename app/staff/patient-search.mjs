// The second key supplies stable, bounded cursor pagination for each lookup.
export const patientSearchIndex = {searchKeys:1, _id:1};

function fold(value) {
  return typeof value==="string" ? value.trim().normalize("NFC").toLowerCase() : "";
}

function phoneKey(value) {
  const text=fold(value);
  if (!/^\+?[\d\s().-]+$/.test(text)) return "";
  const digits=text.replace(/\D/g,"");
  if (digits.length<7 || digits.length>15) return "";
  return digits.replace(/^91(?=\d{10}$)/,"");
}

// Include these derived fields in the same write as any future identity changes.
export function patientSearchFields(patient) {
  const searchName=fold(patient.name);
  const keys=new Set(["id:"+fold(patient.patientId)]);
  const email=fold(patient.email);
  if (email) keys.add("email:"+email);
  for (const value of [patient.normalizedPhone,patient.phone]) {
    const phone=phoneKey(value);
    if (phone) keys.add("phone:"+phone);
  }
  // One to three code points per key preserves infix search with linear storage.
  const letters=Array.from(searchName);
  for (let i=0;i<letters.length;i++) {
    for (let length=1;length<=3 && i+length<=letters.length;length++) {
      keys.add("name:"+letters.slice(i,i+length).join(""));
    }
  }
  return {searchKeys:[...keys],searchName};
}

export function patientFilter(query) {
  const text=fold(query);
  const id="id:"+text;
  if (text.includes("@")) return {searchKeys:"email:"+text};
  const phone=phoneKey(text);
  if (phone) return {searchKeys:{$in:[id,"phone:"+phone]}};
  if (/^[a-z0-9_-]*[-_][a-z0-9_-]*\d[a-z0-9_-]*$/.test(text)) return {searchKeys:id};

  // An opaque ID can also be a name. Both alternatives use index equality.
  const letters=Array.from(text);
  const key="name:"+letters.slice(-3).join("");
  const candidates={searchKeys:{$in:[id,key]}};
  if (letters.length<=3) return candidates;
  // Verify the whole literal only within the matching index range.
  return {...candidates,$expr:{$or:[
    {$in:[id,"$searchKeys"]},
    {$gte:[{$indexOfCP:["$searchName",{$literal:text}]},0]}
  ]}};
}

export function patientPage(patients,query,after,projection) {
  const filter=patientFilter(query);
  if (after) filter._id={$gt:after};
  return patients.find(filter,{projection,hint:patientSearchIndex}).sort({_id:1});
}

// Older records and manual imports have no derived fields. The null key is
// indexed too, so once caught up this probe examines no patient documents.
export async function indexMissingPatients(patients) {
  const projection={patientId:1,name:1,phone:1,normalizedPhone:1,email:1};
  let after;
  let updated=0;
  for (;;) {
    const filter=after ? {searchKeys:null,_id:{$gt:after}} : {searchKeys:null};
    const batch=await patients.find(filter,{projection,hint:patientSearchIndex})
      .sort({_id:1}).limit(100).toArray();
    if (!batch.length) return updated;
    const result=await patients.bulkWrite(batch.map(row=>({updateOne:{
      filter:{_id:row._id,searchKeys:null},
      update:{$set:patientSearchFields(row)}
    }})),{ordered:false});
    updated+=result.modifiedCount;
    after=batch.at(-1)._id;
    if (batch.length<100) return updated;
  }
}
