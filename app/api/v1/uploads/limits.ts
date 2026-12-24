import "server-only";
import type { Db, ObjectId } from "mongodb";

const maxReservations=20;
const windowMs=10*60*1000;
type Window={
  _id:string;
  entries:{key:string;at:Date}[];
  expiresAt:Date;
};

// One atomic update per actor across all sessions and application instances.
// Include the key so simultaneous retries racing the first insert share a slot.
export async function reserveSlot(db:Db,actor:ObjectId,requestKey:string){
  const result=await db.collection<Window>("staffLimits").findOneAndUpdate(
    {_id:"upload:"+actor.toHexString()},
    [
      {$set:{entries:{$filter:{
        input:{$ifNull:["$entries",[]]},
        cond:{$gt:["$$this.at",{$subtract:["$$NOW",windowMs]}]}
      }}}},
      {$set:{entries:{$cond:[
        {$or:[{$in:[requestKey,"$entries.key"]},{$gte:[{$size:"$entries"},maxReservations]}]},
        "$entries",
        {$concatArrays:["$entries",[{key:requestKey,at:"$$NOW"}]]}
      ]}}},
      // TTL only cleans up idle actors. Rejections never extend the window.
      {$set:{expiresAt:{$add:[{$max:"$entries.at"},windowMs]}}}
    ],
    {upsert:true,returnDocument:"after"}
  );
  if(!result) throw new Error("Upload rate limit unavailable");
  if(result.entries.some(entry=>entry.key===requestKey)) return 0;
  const earliest=Math.min(...result.entries.map(entry=>entry.at.getTime()));
  return Math.max(1,Math.ceil((earliest+windowMs-Date.now())/1000));
}
