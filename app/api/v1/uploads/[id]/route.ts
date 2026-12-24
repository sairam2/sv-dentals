import { uploads } from "../service";
type Context={params:Promise<{id:string}>};
export async function GET(request:Request,{params}:Context){return uploads(request,(await params).id);}
export async function POST(request:Request,{params}:Context){return uploads(request,(await params).id);}
