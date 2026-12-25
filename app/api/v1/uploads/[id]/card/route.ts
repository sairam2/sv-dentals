import {cardRequest} from "../../cards";
type Context={params:Promise<{id:string}>};
export async function GET(request:Request,{params}:Context){return cardRequest(request,(await params).id);}
export async function POST(request:Request,{params}:Context){return cardRequest(request,(await params).id);}
