import {ObjectId} from "mongodb";
import {session} from "@/app/staff/auth";
import {can} from "@/app/staff/access";
import {database} from "@/app/staff/store.mjs";
import {saveMarker} from "../save-marker";

const reply=(status:number,data:unknown=null)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function GET(request:Request){
  try{
    const user=await session();
    if(!user)return reply(401);
    if(!can(user,"editIdentity"))return reply(403);
    const marker=saveMarker(request);
    if(!marker?.saveId)return reply(400);
    const db=await database();
    const event=await db.collection("auditEvents").findOne({actor:new ObjectId(user.id),saveId:marker.saveId},
      {projection:{_id:1}});
    return reply(200,{saved:!!event});
  }catch{return reply(503);}
}
