// Stop private display before a redirect, including dialogs in the browser top layer.
export function endAccess(destination:string){
  if(document.documentElement.hasAttribute("data-access-ended"))return;
  document.documentElement.setAttribute("data-access-ended","");
  document.querySelectorAll<HTMLDialogElement>(".staff dialog[open]").forEach(d=>d.close());
  window.dispatchEvent(new Event("staff-access-ended"));
  location.replace(destination);
}

export function denied(response:Response){
  if(response.status!==401 && response.status!==403)return false;
  endAccess(response.status===403?"/staff/denied":
    response.headers.get("X-Session-State")==="changed"?"/staff/changed":"/staff/expired");
  return true;
}

export function warnDraft(e:BeforeUnloadEvent){
  if(!document.documentElement.hasAttribute("data-access-ended"))e.preventDefault();
}
