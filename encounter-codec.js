// Included inside the generated decoder. Island details are referenced by other
// tools before the curves arrive, so keep those same objects when adding rows.
return (type, payloads) => {
  const series = window.ENCOUNTER_CATALOG.filter(p => p.sleep === type).flatMap(p => p.series);
  if (series.length !== payloads.length) throw Error('相遇数据版本不符');
  series.forEach((s, index) => {
    Object.defineProperty(s, 'rows', {enumerable:true, configurable:true, get(){
      const [chance,count,candy] = unpack(payloads[index],3,s.rowCount);
      const rows = chance.map((v,i) => [s.step*i,v/100,count[i]/100,candy[i]/100]);
      Object.defineProperty(s,'rows',{enumerable:true,value:rows});
      payloads[index] = '';
      return rows;
    }});
  });
};
