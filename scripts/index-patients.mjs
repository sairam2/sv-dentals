import { MongoClient } from "mongodb";
import { indexMissingPatients, patientSearchIndex } from "../app/staff/patient-search.mjs";

const uri=process.env.MONGODB_URI;
if (!uri) throw new Error("Set MONGODB_URI with an explicit database name");
let client;
try {
  client=new MongoClient(uri,{serverSelectionTimeoutMS:5000});
  if (!client.options.dbName || client.options.dbName==="test" && !uri.split("?")[0].endsWith("/test")) {
    throw new Error("Missing database name");
  }
  const patients=client.db().collection("patients");
  await patients.createIndex(patientSearchIndex);
  const updated=await indexMissingPatients(patients);
  console.log("Indexed "+updated+" patient records.");
} catch {
  console.error("Patient indexing failed. Check the connection, database name and write permissions before retrying.");
  process.exitCode=1;
} finally {
  await client?.close();
}
