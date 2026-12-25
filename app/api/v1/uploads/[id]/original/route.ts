import {extraction} from "../../extraction";
export function GET(request:Request,context:Parameters<typeof extraction>[1]){
  return extraction(request,context,true);
}
