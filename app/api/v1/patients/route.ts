import { readPatients } from "./read";

export function GET(request:Request) {
  return readPatients(request);
}
