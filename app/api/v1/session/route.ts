import { session } from "@/app/staff/auth";

export async function GET() {
  const headers = {"Cache-Control":"private, no-store"};
  try {
    const user = await session();
    return Response.json(user,{status:user ? 200 : 401,headers});
  } catch {
    return Response.json(null,{status:503,headers});
  }
}
