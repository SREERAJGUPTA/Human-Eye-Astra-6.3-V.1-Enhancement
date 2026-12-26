import {preview} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const server = await preview({preview:{host:'127.0.0.1',port:0}});
const browser=await chromium.launch();
try {
 for(const [width,height] of [[768,1024],[390,844],[1280,720],[1440,900],[320,700]]) {
 const p=await browser.newPage({viewport:{width,height},hasTouch:width<500});
 p.on('pageerror',err=>console.error(err));
 p.setDefaultTimeout(5000);
 await p.goto(server.resolvedUrls.local[0],{waitUntil:'networkidle'});
 const go = async id=>{await p.evaluate(id=>window.__OCULIS_DEBUG__.scrollToSection(id),id); await p.waitForTimeout(200)};
 const snap = async id=>p.screenshot({path:'qa/sakura-codex/check-'+width+'-'+id+'.png'});
 const state=()=>p.evaluate(()=>window.__OCULIS_DEBUG__.getState());
 const drag=async (x,y,dx,dy)=>{await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:10});await p.mouse.up();await p.waitForTimeout(150)};
 await p.fill('#rng-hero-illum','1');await p.waitForTimeout(300);await snap('bright');
 await go('dissect');
 await p.click('[data-dissect-view=section]');await snap('section');
 await p.click('#btn-dissect-explode');await p.waitForTimeout(1000);
 await snap('parts');
 console.log(width,'labels outside viewport',await p.evaluate(()=>[...document.querySelectorAll('.dissect-callout')].filter(el=>{let r=el.getBoundingClientRect();return r.left<0 ||r.right>innerWidth}).map(el=>el.innerText)));
 await go('focus');
 await snap('bench');
 const b=await p.locator('#optical-bench-canvas').boundingBox();
 const x=b.x+b.width*.485-18,y=b.y+b.height*.49;
 const ry=Math.min(b.height*.328,Math.max(74,b.width*.35*.425));
 await drag(x,y-Math.min(ry*.72,108)-6,0,-15);
 assert.equal((await state()).trialPower_D,0);
 await drag(b.x+(b.width<520 ? 30:52),y,b.width*.21,0);
 assert.equal(typeof (await state()).targetDistance_m,'number');
 await p.click('#btn-global-reset');
 await go('correct');await snap('correct');
 const canvas=p.locator('#bench-scene-canvas'),c=await canvas.boundingBox();
 if (width===390) {
   const client = await p.context().newCDPSession(p);
   for (const [type,fraction] of [['touchStart',.5],['touchMove',.58],['touchMove',.72],['touchEnd',0]]) {
    await client.send('Input.dispatchTouchEvent',{type,touchPoints:fraction?[{x:c.x+c.width*fraction,y:c.y+c.height*.43}]:[]});
   }
   await p.waitForTimeout(240);
 } else await drag(c.x+c.width/2,c.y+c.height*.43,c.width*.22,0);
 assert.equal(await canvas.getAttribute('aria-valuenow'),'72');
 assert.equal((await state()).targetDistance_m,'infinity');
 await canvas.press('ArrowLeft');await p.waitForTimeout(150);
 assert.equal(await canvas.getAttribute('aria-valuenow'),'70');
 await snap('slider');
 await p.mouse.click(c.x+c.width*.42,c.y+c.height*.70);
 assert.equal((await state()).targetDistance_m,.25);
 await p.mouse.click(c.x+c.width*.5,c.y+c.height*.25);
 assert.equal((await state()).targetDistance_m,'infinity');
 console.log(width,'passed');
 await p.close();
 }
}finally{await browser.close();await server.close()}
