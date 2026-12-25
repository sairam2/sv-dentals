// Optional for older clients. A receipt commits with its mutation's audit event.
export function saveMarker(request:Request){
  const saveId=request.headers.get("X-Save-ID");
  if(saveId===null)return {};
  return /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(saveId)?{saveId}:null;
}
