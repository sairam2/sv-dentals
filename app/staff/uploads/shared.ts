export const formats=["image/jpeg","image/png","image/webp"];
export const maxBytes=10_000_000;
export const maxPages=5;
export type PageInfo={type:string;size:number;sha256:string};
export type Receipt={uploadId:string;createdAt:string;uploadedBy:string;pageCount:number;storageStatus:"uploaded"};
export type Transfer={uploadId:string;storageStatus:"pending";saved:number[];page?:number;url?:string};
export function validPage(page:PageInfo){
  return formats.includes(page?.type) && Number.isSafeInteger(page.size) && page.size>0 &&
    page.size<=maxBytes && typeof page.sha256==="string" && /^[a-f0-9]{64}$/.test(page.sha256);
}
export function pageLabel(n:number){return n+(n===1?" page":" pages");}
export function uploadTime(value:string){
  return new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(new Date(value))+" IST";
}
