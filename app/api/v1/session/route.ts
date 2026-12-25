import { sessionState } from "@/app/staff/auth";

export async function GET() {
  const headers = {"Cache-Control":"private, no-store"};
  try {
    const {user,changed}=await sessionState();
    return Response.json(user,{status:user ? 200 : 401,headers:changed?{...headers,"X-Session-State":"changed"}:headers});
  } catch {
    return Response.json(null,{status:503,headers});
  }
}
