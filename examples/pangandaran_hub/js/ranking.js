const clamp=(value,min=0,max=1)=>Math.min(max,Math.max(min,Number(value)||0));
const ratio=(matched,total)=>total>0?clamp(matched/total):1;

export function scoreOption(option,{budgetIdr,weights}){
  const availability=option.available?weights.availability:0;
  const budget=budgetIdr>0?(option.totalIdr<=budgetIdr?weights.budget:Math.round(weights.budget*clamp(1-(option.totalIdr-budgetIdr)/budgetIdr))):weights.budget;
  const route=Math.round(weights.route*clamp(option.routeConvenience));
  const preferences=Math.round(weights.preferences*ratio(option.preferenceMatches,option.preferenceTotal));
  const accessibility=Math.round(weights.accessibility*ratio(option.accessibilityMatches,option.accessibilityTotal));
  const breakdown={availability:{value:availability,max:weights.availability},budget:{value:budget,max:weights.budget},route:{value:route,max:weights.route},preferences:{value:preferences,max:weights.preferences},accessibility:{value:accessibility,max:weights.accessibility}};
  const total=Object.values(breakdown).reduce((sum,item)=>sum+item.value,0),maxTotal=Object.values(breakdown).reduce((sum,item)=>sum+item.max,0);
  return {businessId:option.businessId,optionId:option.optionId,totalIdr:option.totalIdr,available:option.available,breakdown,total,maxTotal,commissionUsed:false};
}

export function rankOptions(options,config){return options.map((option)=>({...option,score:scoreOption(option,config)})).sort((a,b)=>b.score.total-a.score.total||a.totalIdr-b.totalIdr||a.businessId.localeCompare(b.businessId)||a.optionId.localeCompare(b.optionId));}
