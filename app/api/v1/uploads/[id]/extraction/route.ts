import {extraction} from "../../extraction";
export const maxDuration=300;
export function GET(request:Request,context:Parameters<typeof extraction>[1]){
  return extraction(request,context);
}
