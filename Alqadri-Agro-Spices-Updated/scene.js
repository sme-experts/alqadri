(() => {
  const panel = document.querySelector('#globe-panel');
  const canvas = document.querySelector('#globe');
  const context = canvas.getContext('2d');
  const control = document.querySelector('#rotate');
  if (!context) {control.hidden = true; return;}
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const rad = Math.PI / 180;
  const tau = Math.PI * 2;
  const land = [
    [[-17,35],[-6,36],[11,37],[29,32],[43,11],[51,11],[43,-12],[35,-23],[19,-35],[12,-28],[9,-5],[0,5],[-10,5],[-17,14]],
    [[-10,36],[-10,44],[-5,48],[5,52],[13,54],[17,60],[28,71],[56,70],[76,73],[111,76],[153,70],[178,66],[163,57],[151,57],[140,47],[137,35],[125,31],[120,23],[109,21],[104,9],[99,8],[97,17],[90,22],[88,21],[80,8],[76,10],[72,21],[68,24],[61,25],[55,30],[56,24],[51,15],[43,13],[40,23],[34,28],[34,34],[26,40],[17,38],[11,44],[1,42],[-6,36]],
    [[95,5],[106,-6],[117,-8],[125,-5],[140,-8],[149,-8],[151,-5],[139,0],[122,1],[115,7],[104,3]],
    [[113,-24],[116,-17],[128,-14],[136,-12],[141,-16],[146,-15],[154,-28],[149,-38],[138,-35],[130,-32],[115,-35]],
    [[48,-12],[50,-16],[47,-25],[43,-25],[44,-17]],
    [[-81,9],[-72,13],[-60,8],[-53,4],[-35,-7],[-43,-23],[-56,-38],[-66,-55],[-73,-48],[-75,-28],[-80,-5]],
    [[-165,67],[-141,69],[-121,72],[-94,75],[-79,70],[-77,58],[-60,53],[-53,48],[-72,42],[-81,29],[-87,19],[-103,21],[-114,32],[-128,50],[-137,58]],
    [[-54,59],[-45,60],[-23,74],[-27,82],[-58,83],[-67,75]]
  ];
  const inside = (x,y,polygon) => polygon.reduce((hit,[ax,ay],i) => {
    const [bx,by] = polygon[(i+1) % polygon.length];
    return (ay>y)!==(by>y) && x < (bx-ax)*(y-ay)/(by-ay)+ax ? !hit : hit;
  },false);
  function sphere(lon,lat) {
    return [Math.sin(lon*rad)*Math.cos(lat*rad), Math.sin(lat*rad), Math.cos(lon*rad)*Math.cos(lat*rad)];
  }
  const dots = [];
  for (let lat=-76;lat<=76;lat+=2.25) {
    const spacing = 2.25 / Math.cos(lat*rad);
    for (let lon=-180;lon<180;lon+=spacing) {
      if (land.some(polygon => inside(lon,lat,polygon))) dots.push(sphere(lon,lat));
    }
  }
  const grid = [];
  for (let lat=-60;lat<=60;lat+=20) {
    grid.push(Array.from({length:91}, (_,i) => sphere(i*4-180,lat)));
  }
  for (let lon=-180;lon<180;lon+=20) {
    grid.push(Array.from({length:61}, (_,i) => sphere(lon,i*3-90)));
  }
  const india = [72.57,23.02];
  const markets = [ ['CANADA',[-106,56]], ['USA',[-98,39]], ['AFRICA',[22,3]], ['INDONESIA',[117,-3]], ['UAE',[54.4,24.5]], ['SAUDI ARABIA',[45,24]], ['QATAR',[51.2,25.3]], ['KUWAIT',[47.5,29.3]], ['BAHRAIN',[50.55,26.1]], ['OMAN',[57,21]] ];
  const routes = markets.map(([name,coords]) => Array.from({length:65},(_,i)=>{const t=i/64; const a=sphere(...india), b=sphere(...coords); const v=a.map((n,j)=>n*(1-t)+b[j]*t); const length=Math.hypot(...v); return v.map(n=>n/length*(1+.13*Math.sin(t*Math.PI)));}));
  let width, height, scale, horizontal=0, vertical=0, xTarget=0, yTarget=0;
  let running = !reduced.matches;
  let visible = true;
  let frame = 0, elapsed = 0, last = 0;
  function queue() {if (!frame && visible) frame = requestAnimationFrame(render);}
  function resize() {
    ({width,height} = panel.getBoundingClientRect());
    scale = Math.min(devicePixelRatio || 1, 1.75);
    canvas.width = Math.round(width*scale);
    canvas.height = Math.round(height*scale);
    queue();
  }
  function state() {
    control.textContent = running ? 'Pause rotation' : 'Play rotation';
    control.setAttribute('aria-pressed', String(running));
    last = 0;
    queue();
  }
  control.addEventListener('click', () => {running = !running; state();});
  reduced.addEventListener('change', () => {running = !reduced.matches; state();});
  panel.addEventListener('pointermove', e => {
    if (!running || reduced.matches || e.pointerType !== 'mouse') return;
    const box = panel.getBoundingClientRect();
    xTarget = (e.clientX-box.left)/width-.5;
    yTarget = (e.clientY-box.top)/height-.5;
    panel.style.setProperty('--mx', xTarget * 24 + 'px');
    panel.style.setProperty('--my', yTarget * 24 + 'px');
  });
  panel.addEventListener('pointerleave', () => {
    xTarget = yTarget = 0;
    panel.style.removeProperty('--mx');
    panel.style.removeProperty('--my');
  });
  new ResizeObserver(resize).observe(panel);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    last = 0;
    if (visible) queue();
  }).observe(panel);
  function render(now) {
    frame = 0;
    if (!width || !visible) return;
    if (running && last) elapsed += Math.min(now-last,32)/1000;
    last = now;
    horizontal += (xTarget-horizontal)*.08;
    vertical += (yTarget-vertical)*.08;
    const yaw = (63+elapsed*12+horizontal*38)*rad;
    const pitch = (18+vertical*25)*rad;
    const sinY=Math.sin(yaw), cosY=Math.cos(yaw), sinP=Math.sin(pitch), cosP=Math.cos(pitch);
    const radius = Math.min(width*.362,height*.32);
    const cx = width*.49, cy = height*.515;
    const project = ([x,y,z]) => {
      const depth = x*sinY+z*cosY;
      return [cx+radius*(x*cosY-z*sinY),cy-radius*(y*cosP-depth*sinP),y*sinP+depth*cosP];
    };
    const g=context;
    g.setTransform(scale,0,0,scale,0,0);
    g.clearRect(0,0,width,height);
    g.save();
    const glow=g.createRadialGradient(cx-radius*.37,cy-radius*.49,radius*.08,cx,cy,radius);
    glow.addColorStop(0,'#397fdb'); glow.addColorStop(.65,'#174b9c'); glow.addColorStop(1,'#081e4a');
    g.fillStyle=glow;g.strokeStyle='#69cfffaa';g.lineWidth=1.2;
    g.shadowColor='#39bfff88';g.shadowBlur=27;
    g.beginPath();g.arc(cx,cy,radius,0,tau);g.fill();g.stroke();g.restore();
    g.strokeStyle='#a3d9ff55';g.lineWidth=.7;
    grid.forEach(line => {
      g.beginPath();
      let pen=false;
      for (const point of line) {
        const [x,y,z] = project(point);
        if (z<0) {pen=false;continue;}
        if (pen) g.lineTo(x,y); else g.moveTo(x,y);
        pen=true;
      }
      g.stroke();
    });
    g.fillStyle='#b6eaff';
    for (const dot of dots) {
      const [x,y,z]=project(dot);
      if (z<=0) continue;
      g.globalAlpha=.18+z*.55;
      const size=.9+radius*.004;
      g.fillRect(x,y,size,size);
    }
    g.globalAlpha=1;
    g.strokeStyle='#ffce7c';g.lineWidth=1.3;
    routes.forEach(route=>{g.beginPath();let pen=false;route.map(project).forEach(([x,y,z])=>{if(z<0){pen=false;return;} if(pen)g.lineTo(x,y);else g.moveTo(x,y);pen=true;});g.stroke();});
    function pin(coords,name,direction) {
      const [x,y,z]=project(sphere(...coords)); if(z<0)return;
      const edge=Math.max(13,Math.min(width-13,x+direction*55));
      g.strokeStyle='#f2cd91a0';g.lineWidth=1;
      g.beginPath();g.moveTo(x,y);g.lineTo(x+direction*15,y+11);g.lineTo(edge,y+11);g.stroke();
      g.fillStyle='#f6d593';g.beginPath();g.arc(x,y,4,0,tau);g.fill();
      g.fillStyle='#f8f1de';g.font='700 11px system-ui';g.textAlign=direction===1?'right':'left';
      g.fillText(name,edge,y+(direction===1?26:0));
    }
    pin(india,'INDIA',1); markets.forEach(([name,coords],i)=>{if(i<4)pin(coords,name,-1);else {const [x,y,z]=project(sphere(...coords));if(z>0){g.fillStyle='#ffce7c';g.beginPath();g.arc(x,y,3,0,tau);g.fill();}}}); pin([48,25],'GULF / GCC',-1);
    const orbit = (angle,dist) => [cx+Math.cos(angle)*radius*dist+horizontal*8,cy+Math.sin(angle)*radius*(dist-.31)+vertical*10];
    const crate = orbit(2.44+elapsed*.13,1.29);
    const grain = orbit(.53+elapsed*.11,1.3);
    const cotton = orbit(-.65-elapsed*.10,1.25);
    function polygon(points,fill,stroke) {
      g.beginPath();
      points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
      g.closePath();g.fillStyle=fill;g.fill();
      if (stroke) {g.strokeStyle=stroke;g.stroke();}
    }
    g.save();
    g.translate(...crate);
    g.rotate(Math.sin(elapsed)*.13);
    const s=Math.max(13,radius*.14);
    polygon([[-s,0],[0,-s*.55],[s,0],[0,s*.53]],'#e9b760','#f9d69b');
    polygon([[-s,0],[0,s*.53],[0,s*1.3],[-s,s*.76]],'#a36b34','#ddb36e');
    polygon([[0,s*.53],[s,0],[s,s*.76],[0,s*1.3]],'#c58f46','#ddb36e');
    for (let i=-1;i<=1;i++) {
      g.fillStyle=['#d96935','#afcf74','#eaa24f'][i+1];
      g.beginPath();g.arc(s*i*.39,-s*.12-i*s*.08,s*.23,0,tau);g.fill();
    }
    g.restore();
    function orb(x,y,r,colors) {
      const fill=g.createRadialGradient(x-r*.32,y-r*.42,1,x,y,r);
      fill.addColorStop(0,colors[0]);fill.addColorStop(1,colors[1]);
      g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,tau);g.fill();
    }
    for (let i=0;i<4;i++) orb(grain[0]+(i%2)*s*.45,grain[1]+Math.floor(i/2)*s*.52,s*.34,['#ffe6a3','#9e6d30']);
    for (let i=0;i<3;i++) orb(cotton[0]+Math.cos(i*tau/3)*s*.31,cotton[1]+Math.sin(i*tau/3)*s*.32,s*.36,['#fffdeb','#91a28d']);
    if (running) queue();
  }
  resize();
  state();
})();
