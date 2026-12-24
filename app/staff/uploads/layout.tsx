import { Transfers } from "./transfers";
import "./uploads.css";

export default function Layout({children}:{children:React.ReactNode}){
  return <Transfers>{children}</Transfers>;
}
