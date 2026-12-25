// Preloaded only by the isolated test child. Keep synthetic requests on loopback.
import http from "node:http";
import https from "node:https";
import {syncBuiltinESMExports} from "node:module";
const original=https.request;
https.request=function(options,...args){
  if((options.hostname??options.host)!=="0".repeat(32)+".r2.cloudflarestorage.com") return original(options,...args);
  return http.request({hostname:"127.0.0.1",port:Number(process.env.F12_TEST_PORT),
    method:options.method,path:options.path},...args);
};
syncBuiltinESMExports();

import vision from "@google-cloud/vision";
vision.ImageAnnotatorClient.prototype.batchAnnotateImages=async function(input,options){
  if(input.requests.length!==1 || options.retry!==null) throw Error("Unexpected Vision request");
  return [{responses:[{fullTextAnnotation:{text:"Patient name: Synthetic Example\nNotes: <literal>"}}]}];
};
