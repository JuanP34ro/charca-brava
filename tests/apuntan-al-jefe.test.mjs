import test from 'node:test';
import assert from 'node:assert/strict';
import { makePondStage } from '../pond-depth.mjs';
import { eclipseGeometry,eclipseShot } from '../eclipse-shots.mjs';
import { playerPose,duelPosePoints,crossPlan } from '../duel-actors.mjs';
// Don Zumbón vuela por encima de las ranas: sus espadas deben subir hacia él, no ir de lado hacia la compañera.
function layout(width,height){
 const arena=height-298,l={width,height,x:width/2,y:130+arena*.54,size:Math.min(width*.64,arena*.72,420),top:130};
 l.eclipsePad={x:l.x,y:height*.537,rx:height/1024*1536*.189,ry:height*.084};
 l.frogAnchors=makePondStage(l,l.eclipsePad).frogAnchors;
 return l;
}
const rise=({tip,hilt})=>Math.atan2(hilt.y-tip.y,Math.abs(tip.x-hilt.x))*180/Math.PI;
for(const [w,h] of [[320,568],[375,667],[390,664],[390,844],[430,926]])test('Eclipse '+w+'×'+h+': las ranas atacan hacia Don Zumbón',()=>{
 const g=eclipseGeometry(layout(w,h));
 const wave={phase:'counter',move:'wave',visualTime:.16,t:.16,contactAt:.16,swings:{left:0,right:0}};
 const a=duelPosePoints(playerPose(wave,g,'left',0,false,0)),b=duelPosePoints(playerPose(wave,g,'right',0,false,0));
 assert.ok(rise(a)>45&&rise(b)>45,'las dos espadas suben más de 45° en el cruce');
 const cross=crossPlan(g).point;
 assert.ok(cross.y<Math.min(a.hilt.y,b.hilt.y),'el cruce queda por encima de las empuñaduras');
 const dive={phase:'counter',move:'dive',visualTime:.20,t:.20,contactAt:.20,swings:{left:0,right:null}};
 assert.ok(rise(duelPosePoints(playerPose(dive,g,'left',0,false,0)))>40,'Solar recibe el picado con la espada hacia arriba');
 const guard={phase:'charge',move:'wave',visualTime:5,t:.5,swings:{left:null,right:null}};
 const l=playerPose(guard,g,'left',0,false,0),r=playerPose(guard,g,'right',0,false,0);
 // Los dibujos miran hacia arriba: en guardia, las espadas apuntan al cielo y hacia el centro, sin giros raros.
 const gl=duelPosePoints(l),gr=duelPosePoints(r);
 assert.ok(rise(gl)>50&&rise(gr)>50,'en guardia, las espadas apuntan al cielo');
 assert.ok(gl.tip.x>gl.hilt.x&&gr.tip.x<gr.hilt.x,'y hacia Don Zumbón, no hacia fuera');
 assert.ok(Math.abs(l.angle)<.01&&Math.abs(r.angle)<.01,'la guardia es el dibujo tal cual');
 const boss=eclipseShot({phase:'window',t:.5,duration:1.45,hp:5},g,{moving:false}).boss;
 const face={x:boss.x-boss.size*.039,y:boss.y-boss.size*.236};
 assert.ok(face.y<Math.min(l.y,r.y)-g.size*.3,'la cara del jefe queda por encima de las ranas');
 assert.ok(face.y<Math.min(gl.tip.y,gr.tip.y),'Don Zumbón vuela por encima de las espadas');
});
