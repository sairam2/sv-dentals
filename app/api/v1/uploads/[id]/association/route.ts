import { writeIdentity } from "../../../patients/write";
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  return writeIdentity(request,(await params).id,"associate");
}
