// Fixed authored drawings only. Keep the question text as the accessible alternative.
export function figure(name: string): string {
  const aqua = '#61e6ca', violet = '#aba2ff', ice = '#f5f6ef', slate = '#a4b8d5';
  const dim = '#445671', ink = '#141e31', sun = '#ffd488';
  const line = (d: string, c = dim, w = 1.4, dashed = false) =>
    `<path d="${d}" stroke="${c}" stroke-width="${w}" fill="none" ${dashed ? 'stroke-dasharray="4 5"' : ''}/>`;
  const shape = (d: string, c: string, alpha = 1) => `<path d="${d}" fill="${c}" opacity="${alpha}"/>`;
  const text = (x: number, y: number, label: string, c = ice, size = 14, align = 'middle') =>
    `<text x="${x}" y="${y}" text-anchor="${align}" fill="${c}" font-size="${size}">${label}</text>`;
  const dot = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const at = (x: number, y: number, inside: string, scale = 1, flip = false) =>
    `<g transform="translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})">${inside}</g>`;
  const arrow = (x: number, y: number, dx: number, dy: number, c = aqua) =>
    `<g transform="translate(${x} ${y}) rotate(${Math.atan2(dy,dx) * 180/Math.PI})">` +
    line(`M0 0 H${Math.hypot(dx,dy)-4}`,c,2.4) + at(Math.hypot(dx,dy),0,shape('M0 0L-10 -5V5Z',c)) + '</g>';
  const track = line('M17 107H323M35 113H98M118 113H151M232 113H303');
  const sea = (y: number) => at(15,y, line('M0 0' + 'q8 6 16 0t16 0'.repeat(10),slate,1.3) +
    line('M10 10h34m10 0h9m72 0h34m46 0h21m47 0h13',dim,1.2));
  function wheel(x: number) {
    return dot(x,-7,7,ink) + dot(x,-7,5.7,slate) + dot(x,-7,2.7,ink);
  }
  const boat = (c: string) => shape('M-29 -10h56l-4 -14h-12l-5 -9h-18v9h-17Z',ice)
    + shape('M-26 -21h47l2 7h-49ZM-8 -30H4l3 5H-8Z',dim)
    + line('M-16 -21v7m9 -7v7m9 -7v7m9 -7v7',ice,2.2)
    + shape('M-35 -11H37L26 0H-30Z',c) + line('M-23 -6h12',ink,2);
  const carriage = (c: string) => shape('M-32 -8v-20q0 -4 5 -4h54q5 0 5 4v20Z',c)
    + line('M-29 -8H29',ice,3) + wheel(-20) + wheel(20);
  const trees = [27,45,282,308].map((x,i) => at(x,106,shape('M0 -43l-10 21h5l-8 15H13L5 -22h5Z','#30485e')+
    line('M0 0v-20',dim,2),[.86,.49,.59,1.1][i])).join('');
  const east = (label = 'positive') => arrow(230,19,80,0,slate)+text(222,23,label,slate,12,'end');
  const pause = (x:number) => dot(x,50,12,sun)+line(`M${x-3} 46v8m6 -8v8`,ink,3);
  const pin = (x:number,c:string) => dot(x,107,6,c)+dot(x,107,2.5,ink);

  // The graph uses a single linear scale on each axis, including negative velocities.
  function trace(t0:number, v0:number, t1:number, v1:number, jump = false) {
    const top = Math.max(0,v0,v1), bottom = Math.min(0,v0,v1);
    const y = (v:number) => 34+94*(top-v)/(top-bottom);
    const x = (t:number) => 56+226*t/t1;
    const z=y(0), left=x(t0), right=x(t1), a=y(v0), b=y(v1);
    let g = text(56,16,'v (m/s)',slate,12)+text(322,z+21,'t (s)',slate,12);
    for(let i=1;i<=t1;i++) g+=line(`M${x(i)} 34V128`,'#263851');
    for(let i=0;i<=4;i++) g+=line(`M56 ${34+i*23.5}H282`,'#263851');
    g+=arrow(56,135,0,-112,slate)+arrow(56,z,263,0,slate);
    g+=text(43,z+5,'0',slate,12);
    for(const v of [v0,v1]) if(v) {
      g+=text(46,y(v)+5,String(v).replace('-','−'),ice,13,'end');
      if(!jump) g+=line(`M56 ${y(v)}H${v===v0?left:right}`,dim,1.5,true);
    }
    for(const t of [jump?2:t0,t1]) if(t){
      g+=line(`M${x(t)} ${z}V${t===t1?b:a}`,dim,1.5,true);
      g+=text(x(t)+(t===t1?10:-10),z+17,String(t),ice,13);
    }
    const segment=(u:number,v:number,p:number,q:number,c:string)=>
      line(`M${u} ${v}L${p} ${q}`,c,3)+dot(u,v,4,c)+dot(p,q,4,c);
    if(jump) return g+line(`M${x(2)} ${a}V${b}`,slate,1.5,true)+
      segment(left,a,x(2),a,aqua)+segment(x(2),b,right,b,violet);
    return g+segment(left,a,right,b,aqua);
  }

  let scene = '';
  switch(name) {
    case 'cross': scene=trace(0,6,4,-2); break;
    case 'reverse': scene=trace(2,-8,5,-2); break;
    case 'triangle': scene=trace(0,0,2,-6); break;
    case 'trapezium': scene=trace(0,-4,4,-2); break;
    case 'rectangles': scene=trace(0,3,5,-2,true); break;
    case 'split': scene=trace(0,-4,4,4); break;
    case 'walk':
      scene=trees+track+line('M26 107H242',aqua,4)+line('M242 107H314',violet,4)
        +pin(26,aqua)+pin(242,ice)+pin(314,violet)
        +at(125,101,dot(4,-44,5,sun)+line('M0 -19l-7 12 -9 4M0 -19l10 7 4 9',ice,4)
          +line('M-12 -24l5 -9 10 -2 6 9 10 -1',sun,3)+line('M0 -19l3 -16',aqua,8))
        +text(134,32,'30 m',aqua,16)+text(278,32,'10 m',violet,16)
        +arrow(26,45,216,0)+arrow(252,45,62,0,violet)+text(134,134,'10 s')+text(278,134,'10 s');
      break;
    case 'ferry':
      scene=sea(109)+at(206,109,boat(aqua),1.25)+line('M19 97h81M32 98v17M90 98v17',slate,4)
        +shape('M45 95V77h20v18ZM68 95V77h20v18Z',sun)
        +line('M54 77v6m23 -6v6',dim,4)+pause(61)+text(61,24,'10 s',sun)
        +arrow(116,50,189,0)+text(208,33,'3 m/s',aqua)+text(208,141,'60 m');
      break;
    case 'bus':
      scene=track+pause(65)+pause(275)+text(65,24,'5 s',sun)+text(275,24,'5 s',sun)
        +line('M65 64V99M275 64V99',dim,1.5,true)+pin(65,sun)+pin(275,sun)
        +at(170,107,carriage(aqua)+shape('M-28 -27h53l4 10h-57Z',ink)+line('M-16 -27v10m11 -10v10m11 -10v10m10 -10v10',aqua,2),1.3)
        +text(170,35,'80 m',aqua)+arrow(105,50,130,0)+text(170,137,'40 s total');
      break;
    case 'delay':
      scene=track+at(111,107,shape('M-80 -38H35Q57 -38 80 -8L70 -2H-80Z',ice)
        +shape('M-80 -13H75L79 -8H-80Z',aqua)+shape('M36 -34H44L65 -18H39Z',ink)
        +line('M-73 -25h14m13 0h14m13 0h14m13 0h14',dim,8))
        +text(111,30,'5 m/s   ·   6 s',aqua)+arrow(34,48,150,0)
        +pause(268)+text(268,24,'? s',sun)+pin(268,sun)+line('M268 65V99',dim,1.5,true)+text(170,138,'Average   3 m/s');
      break;
    case 'west':
      scene=trees+track+east('east +')+arrow(120,72,-70,0)+text(82,57,'4 m/s',aqua)
        +at(174,107,dot(-21,-14,14,ice)+dot(-21,-14,12,ink)+dot(21,-14,14,ice)+dot(21,-14,12,ink)
          +line('M-21 -14l7 -19 15 18 20 1 -12 -15 -23 1',aqua,2.8)
          +line('M1 -15l-1 -13 10 -6 -11 -12 -6 9 -10 2',ice,4)+dot(-5,-52,5,sun),1.15)
        +text(39,136,'W',slate)+text(301,136,'E',slate);
      break;
    case 'axis':
    case 'grams': {
      const rock=name==='grams';
      const body=rock?shape('M-14 -3l8 -9 12 1 9 9 -6 12 -16 2Z',sun)+shape('M-14 -3l12 2 11 11 -16 2Z','#bf814f'):
        dot(0,0,12,aqua)+dot(-3,-4,4,ice);
      scene=arrow(50,126,0,-101,slate)+text(65,39,'up +',slate,12,'start')
        +line('M104 137H237',dim,2)+line('M159 31v42M172 18v55',dim,2,true)
        +at(165,99,body)+arrow(207,30,0,83)+text(224,78,rock?'8 m/s':'6 m',aqua,15,'start')
        +(rock?text(116,103,'250 g'):text(115,72,'2 s')+dot(165,27,12,dim)+dot(165,27,10,ink));
      break;
    }
    case 'boats':
      scene=east('east +')+sea(112)+at(76,112,boat(aqua))+at(263,112,boat(violet),1,true)
        +arrow(47,64,96,0)+arrow(296,64,-60,0,violet)+text(83,48,'+8 kg m/s',aqua)+text(259,48,'−5 kg m/s',violet);
      break;
    case 'pair':
    case 'brake': {
      const pair=name==='pair';
      scene=track+east('right +')+at(75,107,carriage(aqua))+at(265,107,carriage(violet))
        +text(75,92,pair?'2 kg':'3 kg',ink)+text(265,92,pair?'4 kg':'3 kg',ink)
        +arrow(40,61,pair?78:95,0)+arrow(pair?293:243,61,pair?-52:38,0,violet)
        +text(77,47,pair?'3 m/s':'+5 m/s',aqua)+text(265,47,pair?'2 m/s':'+2 m/s',violet);
      if(!pair) scene+=line('M170 35V135',dim,1,true)+text(75,139,'Before',slate,12)+text(265,139,'After',slate,12);
      break;
    }
    case 'mass':
      scene=east('positive')+track+at(240,107,carriage(aqua),1.5)+text(240,84,'? kg',ink,16)
        +arrow(173,83,-119,0)+text(114,66,'−3 m/s',aqua)+text(170,139,'p = −12 kg m/s');
      break;
    case 'launch': {
      const rocket=shape('M-8 0L-18 11V-3L-9 -15H9L18 -3V11L8 0Z',aqua)
        +shape('M-9 0V-25Q-8 -36 0 -45Q8 -36 9 -25V0Z',ice)+dot(0,-23,6,ink)+dot(0,-23,4,violet);
      scene=line('M165 19V133',dim,1,true)+at(80,107,rocket)+line('M45 120H115',slate,4)
        +text(80,36,'500 g')+text(80,143,'At rest',slate,12)
        +at(222,67,rocket+shape('M-7 1L0 33 7 1Z',sun))+arrow(253,95,0,-66)
        +text(294,62,'+12 m/s',aqua,13)+text(222,143,'Later',slate,12);
      break;
    }
    case 'return':
    case 'cancel': {
      const out=name==='return';
      scene=line('M44 40V111M296 40V111',dim,1.4,true)+pin(44,violet)+pin(296,aqua)
        +arrow(44,59,252,0)+arrow(296,92,-252,0,violet)
        +text(170,38,out?'60 m   ·   10 s':'+4 m/s   ·   3 s',aqua,16)
        +text(170,119,out?'60 m   ·   20 s':'−2 m/s   ·   ? s',violet,16)
        +text(44,135,'Start',slate,12)+text(296,135,'Turn',slate,12);
      break;
    }
    case 'clock':
      scene=line('M95 19V135M155 19V135M84 135H166M84 19H166')
        +shape('M100 54H150V102H100Z',aqua)+line('M125 54V102',ink,2)
        +arrow(74,135,0,-116)+text(40,82,'18 m',aqua)
        +text(235,37,'2 m/s',aqua)+at(233,28,pause(0))
        +text(235,129,'15 s total');
      break;
    case 'sign':
      scene=east('right +')+track+arrow(274,71,-208,0)+text(170,55,'4 s',aqua,16)
        +pin(274,aqua)+pin(196,slate)+pin(66,violet)+text(274,138,'+3 m',aqua)+text(196,138,'0',slate)+text(66,138,'−5 m',violet);
      break;
    case 'predict':
      scene=arrow(46,132,0,-112,slate)+arrow(46,76,275,0,slate)
        +text(46,15,'v (m/s)',slate,12)+text(311,99,'t (s)',slate,12)+text(30,81,'0',slate,12)
        +text(26,131,'−5')+text(253,96,'3')+line('M253 36V76',dim,1.4,true)
        +line('M46 126L253 36',aqua,3)+dot(46,126,4,aqua)+dot(253,36,13,violet)
        +text(253,41,'?',ink)+text(138,48,'+3 m/s²',aqua,16);
      break;
    case 'path':
      scene=track+arrow(195,41,-150,0)+arrow(45,76,250,0,violet)
        +text(120,26,'6 m west',aqua)+pin(45,aqua)+pin(195,slate)+pin(295,violet)
        +text(45,137,'Turn',slate)+text(195,137,'Start',slate)+text(295,137,'+4 m',violet);
      break;
    case 'findv':
      scene=east()+track+arrow(173,83,-119,0)+text(114,66,'−3 kg m/s',aqua)
        +shape('M200 84Q240 69 280 84V101Q240 112 200 101Z',violet)
        +shape('M200 84Q240 69 280 84Q240 95 200 84Z',ice)+text(240,136,'500 g');
      break;
    case 'bounce':
      scene=line('M286 17V138',slate,6)+line('M296 20V135',dim,11,true)
        +dot(268,50,13,aqua)+dot(268,105,13,violet)+arrow(70,50,175,0)+arrow(245,105,-117,0,violet)
        +text(158,32,'+3 m/s',aqua)+text(186,134,'−2 m/s',violet)+text(38,81,'2 kg');
      break;
    case 'balance': {
      const skater=(c:string)=>dot(8,-31,5,sun)+line('M-16 -5l13 -12 7 11',ice,4)
        +line('M-3 -17l7 -6',c,8)+line('M-12 -17l14 -7 7 8h7',c,3)
        +line('M-20 -2h11m9 0h11',slate,2);
      scene=track+text(170,24,'Total momentum = 0')
        +at(75,107,skater(aqua))+at(265,107,skater(violet),1,true)
        +text(75,136,'A',aqua)+text(265,136,'6 kg',violet)
        +text(77,50,'+12 kg m/s',aqua)+arrow(30,61,100,0)+text(265,54,'v = ?',violet);
      break;
    }
    default: return '';
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 340 155" width="100%" style="display:block;height:auto" font-family="system-ui,sans-serif" font-weight="600" stroke-linecap="round" stroke-linejoin="round">${scene}</svg>`;
}
