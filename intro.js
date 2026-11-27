(() => {
  const dialog = document.querySelector('#brand-intro');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const root = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = dialog.querySelector('.intro-nav-arrow');
  const svg = dialog.querySelector('.intro-logo');
  const black = dialog.querySelector('.intro-black');
  const ink = dialog.querySelector('.intro-zoom-ink');
  const base = [54,26,145,166];
  const canvas=dialog.querySelector('.intro-zoom-canvas');
  let ctx, ring, arrow;
  try {
    ctx=canvas?.getContext('2d',{alpha:true});
    if(ctx) {
      ring=new Path2D(svg.querySelector('#intro-white-symbol').getAttribute('d'));
      arrow=new Path2D(svg.querySelector('#intro-nav-symbol').getAttribute('d'));
    }
  } catch {ctx=null;}
  if(!ring||!arrow)ctx=null;
  let density=1;
  let zoomCanvas=false;
  const paths = [...dialog.querySelectorAll('[data-trace]')].map(node => ({node,length:node.getTotalLength()}));
  let raf=0, zoom=0, timer=0, returnTo=null, zoomLevel=0, viewport=null;
  function close() {
    cancelAnimationFrame(raf);
    clearTimeout(zoom);
    clearTimeout(timer);
    root.classList.remove('intro-on','intro-revealing');
    zoomCanvas=false;
    if (dialog.open) dialog.close();
    if (returnTo?.isConnected) returnTo.focus({preventScroll:true});
    returnTo=null;
  }
  function begin(trigger=null) {
    if (motion.matches || dialog.open) return;
    returnTo=trigger;
    dialog.classList.remove('is-drawn','is-reveal','is-canvas');
    pointer.style.opacity='0';
    zoomLevel=0;
    black.style.opacity='1';
    ink.removeAttribute('fill-opacity');
    paths.forEach(({node,length}) => {
      node.style.opacity='0';
      node.style.strokeDasharray=String(length);
      node.style.strokeDashoffset=String(length);
    });
    try { dialog.showModal(); } catch { return; }
    root.classList.add('intro-on');
    measure();
    camera();
    timer=setTimeout(close,4800);
    let t0;
    const total=paths.reduce((n,p)=>n+p.length,0);
    const drawMs=1630, glide=86, openingMs=145;
    const ease=p=>p*p*(3-2*p);
    const traces=paths.map(p=>({...p,start:p.node.getPointAtLength(0),end:p.node.getPointAtLength(p.length),ms:drawMs*p.length/total}));
    const first=traces[0].start;
    const home={x:143,y:88.76};
    let angle=0, index=0, drawnUntil=0, dockingAngle=null;
    function pos(x,y,aim,opacity=1) {
      angle+=((((aim+40-angle)%360)+540)%360-180)*.24;
      place(x,y,angle,.62);
      pointer.style.opacity=String(opacity);
    }
    function place(x,y,rotation,size) {
      pointer.setAttribute('transform',`translate(${x} ${y}) rotate(${rotation}) scale(${size}) translate(${-home.x} ${-home.y})`);
    }
    function draw(t) {
      t0 ??= t;
      const elapsed=t-t0-openingMs;
      if (elapsed<0) {
        const p=ease((elapsed+openingMs)/openingMs);
        pos(first.x+13*(1-p),first.y-14*(1-p),143,p);
      } else {
        while(index<traces.length-1&&elapsed>=drawnUntil+traces[index].ms+glide) {
          const prev=traces[index];
          prev.node.style.opacity='1';
          prev.node.style.strokeDashoffset='0';
          drawnUntil+=prev.ms+glide;
          index++;
        }
        const {node,length,ms,end}=traces[index], local=elapsed-drawnUntil;
        if (local<ms) {
          const at=length*local/ms;
          node.style.opacity='1';
          node.style.strokeDashoffset=String(length-at);
          const a=node.getPointAtLength(at), b=node.getPointAtLength(Math.min(at+4,length));
          pos(a.x,a.y,Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI);
        } else if (index<traces.length-1) {
          node.style.strokeDashoffset='0';
          const next=traces[index+1].start,p=ease((local-ms)/glide);
          pos(end.x+(next.x-end.x)*p,end.y+(next.y-end.y)*p,Math.atan2(next.y-end.y,next.x-end.x)*180/Math.PI,.95-.18*Math.sin(Math.PI*p));
        } else {
          node.style.strokeDashoffset='0';
          if (dockingAngle===null) dockingAngle=((((angle%360)+540)%360)-180);
          const t=Math.min(1,(local-ms)/235), p=ease(t);
          place(end.x+(home.x-end.x)*p,end.y+(home.y-end.y)*p,dockingAngle*(1-p),.62+.38*p);
          pointer.style.opacity='1';
          if (t===1) {
            pointer.removeAttribute('transform');
            dialog.classList.add('is-drawn');
            zoom=setTimeout(reveal,155);
            return;
          }
        }
      }
      raf=requestAnimationFrame(draw);
    }
    raf=requestAnimationFrame(draw);
  }
  function measure() {
    const [, , w,h]=base, {width:sw,height:sh}=svg.getBoundingClientRect();
    if(!sw||!sh)return;
    const startScale=Math.min(sw*.59/w,sh*.55/h);
    const endZoom=Math.max(5.8,sw*2.8/(w*startScale),sh*2.3/(h*startScale));
    viewport={sw,sh,startScale,endZoom};
  }
  function camera() {
    if(!viewport)return;
    const [x,y,w,h]=base,{sw,sh,startScale,endZoom}=viewport;
    const scale=startScale*Math.pow(endZoom,zoomLevel);
    const sx=sw/scale, sy=sh/scale;
    svg.setAttribute('viewBox',[x+(w-sx)/2,y+(h-sy)/2,sx,sy].map(v=>v.toFixed(4)).join(' '));
  }
  function sizeCanvas() {
    if(!viewport||!ctx)return;
    const {sw,sh}=viewport;
    density=Math.min(devicePixelRatio||1,3,Math.sqrt(5000000/(sw*sh)));
    canvas.width=Math.max(1,Math.round(sw*density));
    canvas.height=Math.max(1,Math.round(sh*density));
    ctx.fillStyle='#fff';
  }
  function paintVector(alpha) {
    const {sw,sh,startScale,endZoom}=viewport;
    const [x,y,w,h]=base, scale=startScale*Math.pow(endZoom,zoomLevel);
    const px=canvas.width/sw, py=canvas.height/sh;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.setTransform(px*scale,0,0,py*scale,px*(sw/2-(x+w/2)*scale),py*(sh/2-(y+h/2)*scale));
    ctx.globalAlpha=alpha;
    ctx.fill(ring,'evenodd');
    ctx.fill(arrow);
  }
  addEventListener('resize',()=>{if(dialog.open){measure();if(zoomCanvas)sizeCanvas();else camera();}},{passive:true});
  // Move the SVG camera, not its composited CSS layer. Each frame paints the
  // curves at the viewport's own resolution, even when the mark fills it.
  function reveal() {
    if (!dialog.open) return;
    dialog.classList.add('is-reveal');
    root.classList.add('intro-revealing');
    if(ctx&&viewport)sizeCanvas();
    let start;
    const duration=1140;
    const ease=t=>(1-Math.cos(Math.PI*t))/2;
    const fade=(p,from)=>1-ease(Math.min(1,Math.max(0,(p-from)/(1-from))));
    function paint(now) {
      start??=now;
      const p=Math.min(1,(now-start)/duration);
      // Smooth closed-form curve: continuous speed, without sampled steps.
      zoomLevel=ease(p);
      const alpha=p>=.58?fade(p,.58):1;
      if(ctx&&viewport) {
        paintVector(alpha);
        if(!zoomCanvas) {
          zoomCanvas=true;
          dialog.classList.add('is-canvas');
        }
      } else {
        camera();
        if(p>=.58)ink.setAttribute('fill-opacity',String(alpha));
      }
      if(p>=.45)black.style.opacity=String(fade(p,.45));
      raf=requestAnimationFrame(p<1?paint:close);
    }
    raf=requestAnimationFrame(paint);
  }
  dialog.addEventListener('cancel',e=>e.preventDefault());
  motion.addEventListener?.('change',()=>{if(motion.matches&&dialog.open)close();});
  const force=new URLSearchParams(location.search).get('intro')==='1';
  // Start on every visit to the front page. Direct section links stay direct.
  if (!motion.matches && (force||!location.hash)) begin();
})();
