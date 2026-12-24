import { ObjectId } from "mongodb";
import { session } from "@/app/staff/auth";
import { can, decisions, type Decision, validLevel } from "@/app/staff/access";
import { database, invalidateTotals } from "@/app/staff/store.mjs";

export async function PATCH(request:Request, {params}:{params:Promise<{id:string}>}) {
  const reply = (status:number) => new Response(null,{status,headers:{"Cache-Control":"no-store"}});
  try {
    const origin = request.headers.get("origin");
    if (!origin || origin !== process.env.STAFF_ORIGIN) return reply(403);
    const actor = await session();
    if (!actor) return reply(401);
    if (!can(actor,"manageStaff")) return reply(403);
    const {id} = await params;
    const input = await request.json().catch(()=>null);
    if (!/^[a-f\d]{24}$/i.test(id) || typeof input?.action !== "string"
      || !Object.hasOwn(decisions,input.action) || !Number.isSafeInteger(input.revision)
      || input.revision < 0) return reply(400);

    const action = input.action as Decision;
    const [from,status] = decisions[action];
    const permission = status === "active" ? input.permission : null;
    if (status === "active" && !validLevel(permission)) return reply(400);
    if (action === "approve" && input.confirmed !== true) return reply(400);

    const db = await database();
    const users = db.collection("users");
    const filter = {_id:new ObjectId(id),role:"receptionist",status:from,revision:input.revision};
    const current = await users.findOne(filter,{projection:{permission:1}});
    if (!current) return reply(409);
    if (action === "change" && current.permission === permission) return reply(400);

    const at = new Date();
    const changedBy = new ObjectId(actor.id);
    // Keep the audit entry and revision in the same atomic write, including on standalone MongoDB.
    const event = {action,actor:changedBy,at,from,status,previous:current.permission ?? null,
      permission,revision:input.revision+1,identityConfirmed:action==="approve"};
    const result = await users.updateOne(filter,{
      $set:{status,permission,updatedAt:at,changedBy,
        ...(action==="approve"?{approvedBy:changedBy,approvedAt:at}:{})},
      $inc:{revision:1},
      $push:{accessHistory:event}
    });
    if (result.modifiedCount) await invalidateTotals(db,"staff");
    return reply(result.modifiedCount ? 204 : 409);
  } catch { return reply(503); }
}
