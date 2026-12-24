"use client";

import Icon from "./dashboard-icon";

export default function AccountLink(){
  return <a href="#account" onClick={event=>{
    const account=document.querySelector<HTMLDetailsElement>("#account");
    if(account) {
      event.preventDefault();
      account.open=true;
      account.querySelector("summary")?.focus();
    }
  }}><Icon name="account"/>Account</a>;
}
export function Retry(){ return <button type="button" onClick={()=>window.location.reload()}>Retry</button>; }
