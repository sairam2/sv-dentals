import vision from "@google-cloud/vision";

let client;
export async function recognize(content) {
  client ??= new vision.ImageAnnotatorClient();
  // One budget reservation covers one page and one RPC, including failures.
  const [batch] = await client.batchAnnotateImages({
    requests:[{image:{content},features:[{type:"DOCUMENT_TEXT_DETECTION"}]}]
  },{timeout:25000,retry:null});
  const page=batch.responses?.[0];
  if(!page || page.error?.code) throw Error("Vision unavailable");
  return page.fullTextAnnotation?.text ?? "";
}
