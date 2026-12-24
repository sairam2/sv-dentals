import { session } from "@/app/staff/auth";
import { can, states, type Status } from "@/app/staff/access";
import { ObjectId, type Document } from "mongodb";
import { database } from "@/app/staff/store.mjs";

function reply(status:number, body:unknown = null) {
  return Response.json(body, {status, headers:{"Cache-Control":"private, no-store"}});
}

const pageSize = 20;

export async function GET(request: Request) {
  try {
    const actor = await session();
    if (!actor) return reply(401);
    if (!can(actor,"manageStaff")) return reply(403);
    const params = new URL(request.url).searchParams;
    const status = params.get("status") ?? "pending";
    const query = (params.get("q") ?? "").trim();
    if (!states.includes(status as Status) || query.length > 254 || query.includes("\0")) return reply(400);
    const filters: Document[] = [{role:"receptionist",status}];
    if (query) {
      const literal = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filters.push({$or:[{name:literal},{email:literal}]});
    }
    const cursor = params.get("cursor");
    if (cursor !== null) {
      const match = /^(\d{1,15}):([a-f0-9]{24})$/.exec(cursor);
      if (!match) return reply(400);
      const createdAt = new Date(Number(match[1]));
      filters.push({$or:[{createdAt:{$lt:createdAt}}, {createdAt,_id:{$lt:new ObjectId(match[2])}}]});
    }
    const users = (await database()).collection("users");
    const rows = await users.aggregate([
      {$match:{$and:filters}},
      {$sort:{createdAt:-1,_id:-1}},
      {$limit:pageSize+1},
      {$lookup:{from:"users",localField:"changedBy",foreignField:"_id",as:"doctor",
        pipeline:[{$match:{role:"doctor"}},{$project:{name:1}}]}},
      {$project:{_id:0,id:{$toString:"$_id"},name:1,email:1,status:1,permission:1,
        revision:1,createdAt:1,updatedAt:1,changedBy:{$first:"$doctor.name"}}}
    ]).toArray();
    const counts: { _id: Status; total: number }[] = await users.aggregate([
      {$match:{role:"receptionist",status:{$in:states}}},
      {$group:{_id:"$status",total:{$sum:1}}}
    ]).toArray();
    const items = rows.slice(0,pageSize);
    const last = items[pageSize-1];
    const nextCursor = rows.length > pageSize ? last.createdAt.getTime()+":"+last.id : null;
    return reply(200,{items,nextCursor,counts:Object.fromEntries(counts.map(c=>[c._id,c.total]))});
  } catch { return reply(503); }
}
