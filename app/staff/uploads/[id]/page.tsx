import {notFound} from "next/navigation";
import UploadScreen from "../screen";
export const metadata={title:"Prescription status"};
export default async function Page({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!/^UP-[A-F0-9]{16}$/.test(id)) notFound();
  return <UploadScreen id={id}/>;
}
