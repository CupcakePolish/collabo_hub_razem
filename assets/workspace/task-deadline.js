function workspaceDateKey(value){
  if(!value)return '';
  const text=String(value);
  if(/^\d{4}-\d{2}-\d{2}/.test(text)){
    const day=text.slice(0,10),time=Date.parse(day);
    return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===day?day:'';
  }
  const date=value instanceof Date?value:parsePlDateTime(text);
  return date&&Number.isFinite(date.getTime())?new Intl.DateTimeFormat('sv-SE',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Europe/Warsaw'}).format(date):'';
}
function workspaceDateOffset(day,offset){
  return new Date(Date.parse(day)+offset*86400000).toISOString().slice(0,10);
}
function workspaceDeadline(value,{done=false,today=workspaceDateKey(new Date())}={}){
  const day=workspaceDateKey(value);if(!day)return null;
  const delta=Math.round((Date.parse(day)-Date.parse(today))/86400000);
  const exact=new Date(day+'T12:00Z').toLocaleDateString('pl-PL',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  const relative=new Intl.RelativeTimeFormat('pl',{numeric:'always'});
  const amount=Math.abs(delta);
  const plural=(n,one,few,many)=>n===1?one:n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?few:many;
  let label=exact;
  if(!done){
    if(delta===0)label='Dzisiaj';
    else if(delta===1)label='Jutro';
    else if(delta<0){
      const weeks=Math.floor(amount/7);
      const months=Math.floor(amount/30);
      label=months?`${months} ${plural(months,'miesiąc','miesiące','miesięcy')} po terminie`:weeks?`${weeks} ${plural(weeks,'tydzień','tygodnie','tygodni')} po terminie`:`${amount} ${amount===1?'dzień':'dni'} po terminie`;
    }else{
      const unit=amount>=14?'week':'day';
      const text=relative.format(unit==='week'?Math.floor(amount/7):amount,unit);
      label=text.charAt(0).toUpperCase()+text.slice(1);
    }
  }
  return {day,delta,exact,label,tone:!done&&delta<0?'late':!done&&delta===0?'today':''};
}
