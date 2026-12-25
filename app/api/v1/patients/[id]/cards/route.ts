import {history} from "../../history";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  return history(request,(await params).id);
}
