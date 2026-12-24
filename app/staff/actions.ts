"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { database, digest, invalidateTotals, validEmail } from "./store.mjs";
import { issue, matches, passwordHash, signOut } from "./auth";

async function sameOrigin() {
  const origin=(await headers()).get("origin");
  return !!origin && origin===process.env.STAFF_ORIGIN;
}

export async function logout() {
  if (!await sameOrigin()) throw new Error("Invalid origin");
  await signOut();
  redirect("/staff/login");
}

export async function submit(mode:string, previous:string, form:FormData) {
  const field=(k:string)=>String(form.get(k)??"");
  const email=field("email").trim().toLowerCase();
  const password=field("password");
  const name=field("name").trim();
  const invite=digest(field("invite"));
  if (!await sameOrigin()) return "Check the clinic site address and try again.";
  if (!["login","signup","setup"].includes(mode)) return "Invalid request.";
  if (mode!=="setup" && !validEmail(email)) return "Enter a valid staff email.";
  if (!password || password.length>128) return "Enter a password up to 128 characters.";
  if (mode!=="login" && (password.length<15 || password!==field("confirm")))
    return "Use at least 15 characters and enter the same password twice.";
  if (mode==="signup" && (!name || name.length>100)) return "Enter your full name (up to 100 characters).";
  try {
    const db=await database();
    const users=db.collection("users");
    const at=new Date();
    const audit=(action:string,actor?:unknown)=>db.collection("auditEvents").insertOne({action,actor,at});
    const window=Math.floor(Date.now()/600000);
    for (const [bucket,max] of [["total",100],[mode==="setup"?invite:digest(email),8]] as const) {
      const count=await db.collection("staffLimits").findOneAndUpdate(
        {_id: new (await import("mongodb")).ObjectId(digest(mode+window+bucket).slice(0,24))},
        {$inc:{attempts:1},$set:{expiresAt:new Date((window+1)*600000)}},
        {upsert:true,returnDocument:"after"});
      if (!count || count.attempts>max) return "Too many attempts. Try again in 10 minutes.";
    }
    if (mode==="signup") {
      const hash=await passwordHash(password);
      const result=await users.updateOne({email},{$setOnInsert:{name,email,hash,role:"receptionist",status:"pending",revision:0,createdAt:at}},{upsert:true});
      if (result.upsertedId) {
        await invalidateTotals(db,"staff");
        await audit("staff.requested",result.upsertedId);
      }
      return "pending";
    }
    if (mode==="setup") {
      const hash=await passwordHash(password);
      const doctor=await users.findOneAndUpdate({invite,role:"doctor",status:"invited",until:{$gt:new Date()}},
        {$set:{status:"active",hash,updatedAt:at},$unset:{invite:"",until:""}});
      if (!doctor) return "invalid";
      await audit("doctor.activated",doctor._id);
      return "complete";
    }
    const user=await users.findOne({email});
    if (!await matches(password,user?.hash) || !user) {
      await audit("login.failed",user?._id);
      return "Unable to sign in. Check your email and password.";
    }
    if (user.status!=="active") {
      await audit("login.denied",user._id);
      return user.status==="pending"?"pending":"denied";
    }
    await audit("login.accepted",user._id);
    await issue(user);
  } catch {
    return "Staff access is temporarily unavailable. Please try again.";
  }
  redirect("/staff/dashboard");
}

export async function invitationName(token:string):Promise<string|null> {
  if (!/^[a-f0-9]{64}$/.test(token) || !await sameOrigin()) return null;
  const user=await (await database()).collection("users").findOne({invite:digest(token),role:"doctor",status:"invited",until:{$gt:new Date()}});
  return user?.name ?? null;
}
