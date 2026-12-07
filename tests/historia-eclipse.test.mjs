import test from 'node:test';
import assert from 'node:assert/strict';
import { makePondStage } from '../pond-depth.mjs';
import { eclipseGeometry,eclipseShot } from '../eclipse-shots.mjs';
import { plainFrogPose,STORY_BEATS as B } from '../eclipse-scene.mjs';
// La historia: la onda derriba a las ranas, quedan tumbadas, el sol y la luna las levantan y se transforman.
function layout(width,height){
 const arena=height-298,l={width,height,x:width/2,y:130+arena*.54,size:Math.min(width*.64,arena*.72,420),top:130};
 l.eclipsePad={x:l.x,y:height*.537,rx:height/1024*1536*.189,ry:height*.084};
 l.frogAnchors=makePondStage(l,l.eclipsePad).frogAnchors;
 return l;
}
const story=t=>({phase:'story',t,duration:11.15});
for(const [w,h] of [[320,568],[390,664],[390,844],[430,926]])test('Historia '+w+'×'+h+': caen, el universo las levanta y se transforman',()=>{
 const l=layout(w,h),g=eclipseGeometry(l),pose=(side,t)=>plainFrogPose(side,l,g,t,true);
 assert.equal(pose('left',B.knock-.01),null,'antes de la onda siguen las ranas normales');
 // Tumbadas de espaldas, cada una en su lado: sin amontonarse, dentro del nenúfar y de la pantalla.
 const L=pose('left',7.0),R=pose('right',7.0),pad=l.eclipsePad;
 assert.ok(L.main==='fallen'&&R.main==='fallen'&&L.lying>.99&&R.lying>.99,'quedan tumbadas');
 assert.ok(L.box.x1<g.x&&R.box.x0>g.x,'no se amontonan: cada una a un lado del centro');
 for(const f of [L,R])assert.ok(f.box.x0>Math.max(0,pad.x-pad.rx)&&f.box.x1<Math.min(w,pad.x+pad.rx),'dentro del nenúfar y de la pantalla');
 // Todo parece perdido: Don Zumbón y las heroínas no están; solo las ranas caídas.
 const dark=eclipseShot(story(7.0),g,{moving:true});
 assert.ok(dark.heroic<.01,'aún no hay Solar ni Lunar');
 assert.ok(dark.boss.alpha<.05,'Don Zumbón se ha fundido en la oscuridad');
 // Al salir el sol y la luna se ponen de rodillas; la luz las levanta y desaparecen en la transformación.
 assert.equal(pose('left',B.kneel+.3).main,'kneel','se arrodillan mirando la luz');
 const up=pose('left',(B.lift+B.transform)/2);
 assert.ok(up.main==='ascend'&&up.rise>.3&&up.y<up.ground-g.size*.05,'la luz las eleva');
 assert.ok(pose('right',B.transform+.4).alpha<.05,'se funden en la transformación');
 assert.ok(eclipseShot(story(10.98),g,{moving:true}).heroic>.99,'salen Solar y Lunar');
 // Sin movimiento: mismas posiciones finales, sin saltos.
 const still=plainFrogPose('left',l,g,(B.knock+B.landed)/2,false);
 assert.ok(Math.abs(still.y-still.ground)<1e-6,'sin arco ni rebote');
});
