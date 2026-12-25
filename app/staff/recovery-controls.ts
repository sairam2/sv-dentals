// A disconnected tab must never unlock from an older, still-resolving request.
export function sessionMonitor(browser:Window,validate:(signal:AbortSignal)=>Promise<void>,
  show:(state:"ready"|"failed"|"checking")=>void){
  let paused=false;
  let current:AbortController|undefined;
  function pause(){
    current?.abort();
    current=undefined;
    paused=true;
    show("failed");
  }
  async function check(){
    if(!browser.navigator.onLine)return pause();
    if(current)return;
    if(paused)show("checking");
    const request=new AbortController();
    current=request;
    try{
      await validate(request.signal);
      if(request.signal.aborted)return;
      if(!browser.navigator.onLine)return pause();
      paused=false;
      show("ready");
    }catch{
      if(!request.signal.aborted)pause();
    }finally{
      if(current===request)current=undefined;
    }
  }
  function resume(){
    if(!browser.navigator.onLine)pause();
    else if(!paused)void check();
  }
  browser.addEventListener("offline",pause);
  browser.addEventListener("online",check);
  browser.addEventListener("focus",resume);
  browser.addEventListener("pageshow",resume);
  const timer=browser.setInterval(resume,30000);
  if(!browser.navigator.onLine)pause();
  return {check,stop(){
    current?.abort();
    browser.clearInterval(timer);
    browser.removeEventListener("offline",pause);
    browser.removeEventListener("online",check);
    browser.removeEventListener("focus",resume);
    browser.removeEventListener("pageshow",resume);
  }};
}

// popstate fires after traversal. Restore the editor before Next handles the
// event, then replay the original traversal only after explicit discard.
export function protectHistory(browser:Window,ask:(discard:()=>void)=>void){
  const {history}=browser;
  const url=browser.location.href;
  const entry=history.state;
  const index=()=>(browser as Window & {navigation?:{currentEntry?:{index:number}}}).navigation?.currentEntry?.index;
  const start=index();
  let returning=0;
  let allowed=false;
  function confirm(delta:number){
    ask(()=>{
      allowed=true;
      history.go(delta);
    });
  }
  function handle(event:PopStateEvent){
    if(allowed){allowed=false;return;}
    event.stopImmediatePropagation();
    const now=index();
    if(start!==undefined && now!==undefined && start>=0 && now>=0){
      if(now===start){
        const requested=returning;
        returning=0;
        if(requested)confirm(requested);
        return;
      }
      returning=now-start;
      history.go(-returning);
    }else{
      // Older browsers lack entry indices. Recreate the editor after Back.
      history.pushState(entry,"",url);
      confirm(-1);
    }
  }
  const options={capture:true};
  browser.addEventListener("popstate",handle,options);
  return ()=>browser.removeEventListener("popstate",handle,options);
}

// Keep the conflict pending if the receipt service itself is unreachable.
export function saveAttempt(){
  let attempted=false;
  let conflict=false;
  return {
    async write(send:()=>Promise<void>){
      const retry=attempted;
      attempted=true;
      try{await send();return "done";}
      catch(error){
        const code=error instanceof Error?error.message:"";
        if(code==="409" && retry)conflict=true;
        else if(["400","404","409","422","access"].includes(code))return code;
        return "check";
      }
    },
    receipt(saved:boolean){return saved?"recover":conflict?"409":"missing";}
  };
}
