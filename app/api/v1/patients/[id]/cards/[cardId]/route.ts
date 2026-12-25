import {history} from "../../../history";
export async function GET(request:Request,{params}:{params:Promise<{id:string;cardId:string}>}){
  const {id,cardId}=await params;
  return history(request,id,cardId);
}
