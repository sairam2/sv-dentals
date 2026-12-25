import { uploads } from "./service";
export const maxDuration=300;
export function GET(request:Request){return uploads(request);}
export function POST(request:Request){return uploads(request);}
