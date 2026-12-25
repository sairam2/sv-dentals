import "server-only";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { ObjectId, type Document } from "mongodb";
import { database, digest } from "./store.mjs";
import { can } from "./access";

const cookie = "clinic_session";
const lifetime = 8 * 3600;
function key() {
  const bytes = new TextEncoder().encode(process.env.STAFF_SESSION_SECRET);
  if (bytes.length < 32) throw new Error("Missing session configuration");
  return bytes;
}

export async function passwordHash(password:string, salt=randomBytes(16).toString("hex")) {
  const derived = await new Promise<Buffer>((resolve,reject) =>
    scrypt(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024},
      (error,value)=>error ? reject(error) : resolve(value)));
  return salt+"."+derived.toString("hex");
}

export async function matches(password:string, stored?:string) {
  const hash = await passwordHash(password, stored?.split(".")[0]);
  return !!stored && hash.length === stored.length && timingSafeEqual(Buffer.from(hash),Buffer.from(stored));
}

export async function issue(user:Document) {
  const db = await database();
  const id = randomBytes(32).toString("hex");
  const token = await new SignJWT({}).setProtectedHeader({alg:"HS256"})
    .setIssuer("clinic").setAudience("staff").setJti(id).setSubject(user._id.toString())
    .setIssuedAt().setExpirationTime("8h").sign(key());
  await db.collection("sessions").insertOne({token:digest(id),userId:user._id,
    revision:user.revision,expiresAt:new Date(Date.now()+lifetime*1000)});
  (await cookies()).set(cookie,token,{httpOnly:true,sameSite:"lax",path:"/",maxAge:lifetime,
    secure:process.env.NODE_ENV==="production" || process.env.STAFF_ORIGIN?.startsWith("https:")});
}

export async function session(logout=false,onChanged?:()=>void) {
  const jar = await cookies();
  const token = jar.get(cookie)?.value;
  if (!token) return null;
  const secret = key();
  const verified = await jwtVerify(token,secret,{algorithms:["HS256"],issuer:"clinic",audience:"staff",requiredClaims:["exp","jti","sub"]}).catch(()=>null);
  if (!verified) return null;
  const db = await database();
  const filter = {token:digest(verified.payload.jti),userId:new ObjectId(verified.payload.sub)};
  if (logout) {
    await db.collection("sessions").deleteOne(filter);
    await db.collection("auditEvents").insertOne({action:"logout",actor:filter.userId,at:new Date()});
    return null;
  }
  const record = await db.collection("sessions").findOne({...filter,expiresAt:{$gt:new Date()}});
  if (!record) {onChanged?.();return null;}
  const user = await db.collection("users").findOne({_id:record.userId,revision:record.revision,status:"active",role:{$in:["doctor","receptionist"]}});
  if (!user || !can({role:user.role,status:user.status,permission:user.permission},"read")) {onChanged?.();return null;}
  return {id:user._id.toString(),name:user.name,role:user.role,status:"active",permission:user.permission,
    expiresAt:Math.min(record.expiresAt.getTime(),verified.payload.exp!*1000)};
}

export async function sessionState(){
  let changed=false;
  const user=await session(false,()=>{changed=true;});
  return {user,changed};
}

export async function signOut() {
  await session(true);
  (await cookies()).delete(cookie);
}
