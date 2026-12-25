import "server-only";
import {createHash} from "node:crypto";
import {GetObjectCommand,PutObjectCommand,S3Client} from "@aws-sdk/client-s3";
import {getSignedUrl} from "@aws-sdk/s3-request-presigner";
import sharp from "sharp";
import type {PageInfo} from "@/app/staff/uploads/shared";

export type Original=PageInfo & {key:string};

export function storage(){
  const {R2_ACCOUNT_ID:account,R2_BUCKET_NAME:bucket,R2_ACCESS_KEY_ID:accessKeyId,R2_SECRET_ACCESS_KEY:secretAccessKey}=process.env;
  if(!account || !/^[a-f0-9]{32}$/i.test(account) || !bucket || !/^[a-z0-9-]{3,63}$/.test(bucket) ||
    !accessKeyId || !secretAccessKey) return null;
  const client=new S3Client({
    region:"auto",forcePathStyle:true,credentials:{accessKeyId,secretAccessKey},
    endpoint:"https://"+account+".r2.cloudflarestorage.com",
    requestChecksumCalculation:"WHEN_REQUIRED",maxAttempts:2
  });
  return {
    bucket,
    sign(page:Original){
      return getSignedUrl(client,new PutObjectCommand({
        Bucket:bucket,Key:page.key,ContentLength:page.size,ContentType:page.type,IfNoneMatch:"*"
      }),{expiresIn:180,signableHeaders:new Set(["content-type","content-length","if-none-match"])});
    },
    async read(page:Original){
      const object=await client.send(new GetObjectCommand({Bucket:bucket,Key:page.key}),
        {abortSignal:AbortSignal.timeout(25_000)});
      if(!object.Body || object.ContentLength!==page.size || object.ContentType!==page.type){
        if(object.Body && "destroy" in object.Body) object.Body.destroy();
        return false;
      }
      const bytes=await object.Body.transformToByteArray();
      if(bytes.length!==page.size || createHash("sha256").update(bytes).digest("hex")!==page.sha256) return false;
      return bytes;
    },
    async verify(page:Original){
      const bytes=await this.read(page);
      if(!bytes) return false;
      try {
        const image=sharp(bytes,{limitInputPixels:64_000_000,failOn:"error"});
        const info=await image.metadata();
        if("image/"+info.format!==page.type || (info.pages??1)!==1) return false;
        // Decode a small preview only for validation. R2 retains the exact original.
        await image.resize({width:32,height:32,fit:"inside"}).raw().toBuffer();
        return true;
      } catch {return false;}
    }
  };
}
