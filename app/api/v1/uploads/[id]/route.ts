import { uploads } from "../service";
export const maxDuration=300;
type Context={params:Promise<{id:string}>};
export async function GET(request:Request,{params}:Context){return uploads(request,(await params).id);}
export async function POST(request:Request,{params}:Context){return uploads(request,(await params).id);}
