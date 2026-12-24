import { setTimeout as delay } from "node:timers/promises";
import { MongoServerError, ObjectId, type Db } from "mongodb";

type Scope = "staff" | "uploads";
type Entry<T> = {
  _id:Scope;
  generation:ObjectId;
  leaseUntil?:Date;
  expiresAt?:Date;
  totals?:T;
};

const leaseMs = 15_000;
const freshnessMs = 30_000;

// Only aggregate numbers are shared. Each scope has an independent refresh lease.
export async function cachedTotals<T extends Record<string, number>>(
  db:Db, scope:Scope, count:()=>Promise<T>
):Promise<T> {
  const cache = db.collection<Entry<T>>("statusTotals");
  const deadline = Date.now() + leaseMs + 2_000;
  let backoff = 25;
  while (Date.now() < deadline) {
    const entry = await cache.findOne({_id:scope});
    const now = Date.now();
    if (entry?.totals && entry.expiresAt && entry.expiresAt.getTime() > now) return entry.totals;
    if (entry?.leaseUntil && entry.leaseUntil.getTime() > now) {
      await delay(backoff + Math.random()*backoff);
      backoff = Math.min(400,backoff*2);
      continue;
    }

    // Claim before counting. Only one server can insert or replace this generation.
    const generation = new ObjectId();
    const leaseUntil = new Date(now + leaseMs);
    if (entry) {
      const claimed = await cache.updateOne({_id:scope,generation:entry.generation},
        {$set:{generation,leaseUntil}});
      if (!claimed.matchedCount) continue;
    } else {
      try {
        await cache.insertOne({_id:scope,generation,leaseUntil});
      } catch (error) {
        if (error instanceof MongoServerError && error.code === 11000) continue;
        throw error;
      }
    }

    const owner = {_id:scope,generation};
    try {
      const totals = await count();
      const published = await cache.updateOne(owner,{
        $set:{totals,expiresAt:new Date(now+freshnessMs),generation:new ObjectId()},
        $unset:{leaseUntil:""}
      });
      if (published.matchedCount) return totals;
      // Invalidated or replaced while counting. Read the current generation instead.
    } catch (error) {
      await cache.deleteOne(owner);
      throw error;
    }
  }
  throw new Error("Timed out waiting for status totals");
}
