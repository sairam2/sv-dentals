export type Status={processingStatus:string;associationStatus:string;reviewStatus:string};
export function Badges({row}:{row:Status}){
  return <div className="status-group">
    <span className="verified">Original saved</span>
    <span className={row.processingStatus==="failed"?"failed":""}>{row.processingStatus==="failed"?"Text extraction failed":
      row.processingStatus==="completed"?"Extraction completed":row.processingStatus==="processing"?"Reading prescription":"Waiting to process"}</span>
    {row.associationStatus==="needs_identification" && <span className="identify">Needs identification</span>}
    {row.associationStatus==="linked" && <span>Patient linked</span>}
    {row.reviewStatus==="pending" && <span className="review">Pending review</span>}
    {row.reviewStatus==="verified" && <span className="verified">Readable fields verified</span>}
  </div>;
}
