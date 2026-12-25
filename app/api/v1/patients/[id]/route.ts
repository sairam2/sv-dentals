import { readPatients } from "../read";
import { writeIdentity } from "../write";

export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}){
  return writeIdentity(request,(await params).id,"edit");
}

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  return readPatients(request,(await params).id);
}
