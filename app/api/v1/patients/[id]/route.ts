import { readPatients } from "../read";

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}) {
  return readPatients(request,(await params).id);
}
