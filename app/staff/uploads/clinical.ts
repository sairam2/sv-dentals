export type Field={name:string;value:string|null;unreadable:boolean};
export type Source={page:number;entry:number;fields:Field[]};
export type Decision={page:number;entry:number;action:"new"|"link"|"unresolved";consultationId:string|null};
export type Stamp={name:string;at:string;status:"verified"|"staff_reviewed";unresolved:string[]};
export type Visit={consultationId:string;date:string|null;revision:number;status:string;fields:Field[];
  review?:Stamp;previousReview?:Stamp;corrected?:boolean};
export type Card={cardId:string;revision:number;latest?:{uploadId:string;createdAt:string;pageCount:number};dates:(string|null)[]};
export type WorkspaceData={
  patient:{patientId:string;name:string|null;verificationStatus:string;identityVersion:number};
  cardId:string|null;revision:number;associationVersion:number;cardRevision:number;
  cards:Card[];visits:Visit[];choices:Pick<Visit,"consultationId"|"date">[];
  next:string|null;links:Decision[];sources:Source[];
};
export function fieldName(i:number){
  if(i<4) return ["Date","Observations","Diagnosis","Notes"][i];
  return ["Medicine","Dose","Frequency","Duration"][i%4]+(i>=8?" "+Math.floor(i/4):"");
}
export function blankMedicine(offset:number){
  return Array.from({length:4},(_,i)=>({name:fieldName(offset+i),value:null,unreadable:false}));
}
export function scope(fields:Field[]){
  return {
    readable:fields.filter(f=>f.value).map(f=>f.name),
    unresolved:fields.filter(f=>f.unreadable).map(f=>f.name),
    absent:fields.filter(f=>!f.value && !f.unreadable).map(f=>f.name)
  };
}
export const statuses:Record<string,string>={verified:"Doctor-verified",staff_reviewed:"Staff-reviewed",
  unverified:"Unverified",pending:"Pending review",reopened:"Needs re-review"};
