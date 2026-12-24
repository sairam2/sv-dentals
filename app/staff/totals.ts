import "server-only";
import type { Db } from "mongodb";
import { states, type Status } from "./access";

import { cachedTotals } from "./totals-cache";

export { cachedTotals };

export function staffTotals(db:Db) {
  return cachedTotals(db,"staff",async () => {
    const counts = await db.collection("users").aggregate<{_id:Status;total:number}>([
      {$match:{role:"receptionist",status:{$in:states}}},
      {$group:{_id:"$status",total:{$sum:1}}}
    ]).toArray();
    return Object.fromEntries(counts.map(c=>[c._id,c.total]));
  });
}
