// Azulejo | battle.training Armor S3 | AI controller by Codex
// Flood the board from the scoring tiles once, then steer along short clear chords.
(() => {
  const FP = 65536, RAD = Math.PI / 2048;
  const diff = (a,b) => ((a - b + 6144) % 4096) - 2048;
  const clamp = a => Math.round(FP * Math.max(-1, Math.min(1,a)));
  const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  let W,H,rules,open,goals,paths,roles,traffic;
  const tile = a => (a.x>>16) + W*(a.y>>16);

  function flood(g) {
    const n=W*H, q=new Int32Array(n), cost=new Uint16Array(n);
    cost.fill(65535);
    let head=0,tail=0;
    const start=tile(g);
    cost[start]=0;
    q[tail++]=start;
    while (head<tail) {
      const i=q[head++], x=i%W;
      for (let k=0;k<4;k++) {
        if ((k===0 && !x)||(k===1 && x===W-1)) continue;
        const j=i+(k===0?-1:k===1?1:k===2?-W:W);
        if (open[j] && cost[j]===65535) {
          cost[j]=cost[i]+1;
          q[tail++]=j;
        }
      }
    }
    return cost;
  }

  function waypoint(u,idx) {
    const c=paths[idx], g=goals[idx];
    let i=tile(u), px=u.x/FP, py=u.y/FP, tx=px, ty=py;
    for(let step=0;step<8 && c[i]>0;step++) {
      const x=i%W;
      let best=i, rank=Infinity;
      for(const j of [i-W,i+W,i-1,i+1]) {
        if (!(c[j]<c[i]) || Math.abs(j%W-x)>1) continue;
        const a=j%W+.5, b=((j/W)|0)+.5;
        const score=Math.hypot(a-g.x/FP,b-g.y/FP)+.12*Math.abs(diff(Math.atan2(b-py,a-px)/RAD,u.heading))/512;
        if(score<rank) {best=j;rank=score;}
      }
      if (best===i) break;
      i=best;
      const nx=i%W+.5, ny=((i/W)|0)+.5;
      const count=Math.ceil(4*Math.hypot(nx-px,ny-py));
      for(let t=1;t<count;t++) {
        const a=px+(nx-px)*t/count,b=py+(ny-py)*t/count;
        const l=Math.floor(a-.14),r=Math.floor(a+.14),top=W*Math.floor(b-.14),bot=W*Math.floor(b+.14);
        if (!open[top+l]||!open[top+r]||!open[bot+l]||!open[bot+r]) {
          if (step===0) return [nx,ny];
          return [tx,ty];
        }
      }
      tx=nx;ty=ny;
    }
    return [tx,ty];
  }

  function order(u,o,all) {
    const me=rules.units[u.kind], gun=me.gun;
    const cmd={id:u.id}, state=traffic[u.id];
    let idx=roles[u.id];
    if (idx && !all.some(v=>roles[v.id]===0) && o.score[o.side]<=o.score[1-o.side]) idx=0;
    const g=goals[idx], near=dist(u,g)<g.radius*.81;
    let best=Infinity, target=null;
    for(const b of o.contacts) {
      if (b.kind==='drone'&&!gun.antiAir) continue;
      const d=dist(u,b);
      const p=d/FP+7*b.hpFrac/FP+(d>gun.maxRange?40:0)+(b.seenBy.includes(u.id)?0:4);
      if(p<best){best=p;target=b;}
    }
    let braking=false;
    if(target) {
      const b=target, d=dist(u,b), shift=b.speed*d/gun.shellSpeed;
      const x=Math.round(b.x+shift*Math.cos(b.heading*RAD));
      const y=Math.round(b.y+shift*Math.sin(b.heading*RAD));
      const dx=x-u.x,dy=y-u.y;
      const angle=Math.atan2(dy,dx)/RAD;
      cmd.aimAt=[x,y];
      if(u.ammo!==0 && d<=gun.maxRange && u.reload<=7) {
        const lane=all.every(v=>{
          if (u.id===v.id) return true;
          const a=v.x-u.x,b=v.y-u.y;
          const f=(a*dx+b*dy)/(dx*dx+dy*dy);
          return f<=0||f>=1||Math.abs(a*dy-b*dx)>d*(rules.units[v.kind].radius+.12*FP);
        });
        if(lane && Math.abs(diff(angle,u.turret))<me.turretRate+gun.aimTolerance) {
          braking=true;
          if (!u.reload && (u.speed<me.maxSpeed*.5 || d<8*FP)) cmd.fire=[x,y];
        }
      }
    } else cmd.aimAt=[g.x,g.y];
    if(!o.canMove) return cmd;
    if(u.blocked) state.jam++; else state.jam=Math.max(0,state.jam-1);
    if(state.jam>8 && o.tick>=state.until) {
      state.until=o.tick+13+(u.id%5);
      state.sign=state.sign===1?-1:1;
      state.jam=0;
    }
    if (near || braking) {
      if(target) cmd.steer=clamp(diff(Math.atan2(target.y-u.y,target.x-u.x)/RAD,u.heading)/me.turnRate);
    } else if(o.tick<state.until) {
      cmd.throttle=-FP;cmd.steer=state.sign*FP;
    } else {
      if (idx!==state.goal || u.blocked || !state.wp || (o.tick+u.id)%5===0 ||
          Math.hypot(state.wp[0]-u.x/FP,state.wp[1]-u.y/FP)<.55) {
        state.wp=waypoint(u,idx);
        state.goal=idx;
      }
      const [x,y]=state.wp;
      const da=diff(Math.atan2(y-u.y/FP,x-u.x/FP)/RAD,u.heading);
      cmd.steer=clamp(da/me.turnRate);
      cmd.throttle=clamp(Math.cos(da*RAD)>.65?1:Math.max(0,Math.cos(da*RAD)*.48));
    }
    return cmd;
  }

  globalThis.controller={
    draft:()=>['mbt','mbt','scout','scout'],
    hello(h) {
      W=h.map.width;H=h.map.height;rules=h.rules;
      open=Uint8Array.from(h.map.terrain,t=>rules.terrainSpeed[t]>0?1:0);
      const origin=h.units[0];
      goals=h.objectives.slice().sort((a,b)=>b.weight-a.weight || dist(origin,a)-dist(origin,b));
      paths=goals.map(flood);
      roles={};traffic={};
      let scouts=0;
      for(const u of h.units) {
        roles[u.id]=u.kind==='scout' ? (++scouts)%goals.length : 0;
        traffic[u.id]={jam:0,sign:1,until:0};
      }
    },
    tick(o) {
      const all=o.units.filter(u=>u.alive);
      return {units:all.map(u=>order(u,o,all))};
    }
  };
})();
