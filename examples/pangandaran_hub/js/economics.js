export function calculateEconomics({lines,coordinationFeeIdr,commissions}){
  const terms=new Map(commissions.map((item)=>[item.businessId,item]));
  const disclosed=lines.map((line)=>{const term=terms.get(line.businessId);if(!term)throw new Error(`No commission terms for ${line.businessId}.`);const commissionIdr=Math.round(line.totalIdr*term.ratePct/100)+term.fixedIdr;return {businessId:line.businessId,grossIdr:line.totalIdr,ratePct:term.ratePct,fixedIdr:term.fixedIdr,commissionIdr,netToBusinessIdr:line.totalIdr-commissionIdr,simulated:term.simulated};});
  const peerGrossIdr=lines.reduce((sum,line)=>sum+line.totalIdr,0),commissionTotalIdr=disclosed.reduce((sum,item)=>sum+item.commissionIdr,0),peerNetIdr=disclosed.reduce((sum,item)=>sum+item.netToBusinessIdr,0);
  return {travelerSubtotalIdr:peerGrossIdr,coordinationFeeIdr,travelerTotalIdr:peerGrossIdr+coordinationFeeIdr,commissions:disclosed,commissionTotalIdr,ardianovaRevenueIdr:coordinationFeeIdr+commissionTotalIdr,peerGrossIdr,peerNetIdr};
}
