import * as THREE from 'three';
const host=document.querySelector('#game');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x09091c);scene.fog=new THREE.Fog(0x09091c,22,75);
const camera=new THREE.PerspectiveCamera(55,innerWidth/innerHeight,.1,120);camera.position.set(0,8,12);
const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;host.prepend(renderer.domElement);
scene.add(new THREE.HemisphereLight(0x9f9aff,0x171027,2));
const key=new THREE.DirectionalLight(0xc9a4ff,3);key.position.set(-4,10,5);key.castShadow=true;scene.add(key);
const cyan=new THREE.PointLight(0x5c42ff,35,30);cyan.position.set(0,5,-13);scene.add(cyan);
const mat=(c,em=0)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:em,roughness:.45});
const floor=new THREE.Mesh(new THREE.PlaneGeometry(13,100),mat(0x10152b));floor.rotation.x=-Math.PI/2;floor.position.z=-35;floor.receiveShadow=true;scene.add(floor);
for(let x of [-6.4,6.4]){let rail=new THREE.Mesh(new THREE.BoxGeometry(.16,.5,100),mat(0x4c2a8b,1));rail.position.set(x,.25,-35);scene.add(rail)}
for(let z=3;z>-85;z-=6){let line=new THREE.Mesh(new THREE.BoxGeometry(.08,.02,2.2),mat(0x57369a,1));line.position.set(0,.02,z);scene.add(line)}
const player=new THREE.Group();scene.add(player);
const body=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.7,4,8),mat(0x171a32));body.position.y=.85;body.castShadow=true;player.add(body);
const head=new THREE.Mesh(new THREE.SphereGeometry(.25,16,12),mat(0xe6c4ff));head.position.y=1.48;player.add(head);
const hair=new THREE.Mesh(new THREE.SphereGeometry(.27,12,8),mat(0x11101e));hair.scale.set(1,1.1,.9);hair.position.set(0,1.65,0);player.add(hair);
const aura=new THREE.Mesh(new THREE.TorusGeometry(.65,.035,8,40),new THREE.MeshBasicMaterial({color:0x9c4dff}));aura.rotation.x=Math.PI/2;aura.position.y=.08;player.add(aura);
function soldier(x,z=0){let g=new THREE.Group();let b=new THREE.Mesh(new THREE.CapsuleGeometry(.25,.5,3,7),mat(0x25204b));b.position.y=.65;g.add(b);let h=new THREE.Mesh(new THREE.SphereGeometry(.18,12,8),mat(0x6d52a5,1));h.position.y=1.15;g.add(h);g.position.set(x,0,z);scene.add(g);return g}
let allies=[player], enemies=[], gates=[], bullets=[],running=false,paused=false,level=1,wave=1,gems=0,squad=1,progress=0,last=0,spawn=0,gateAt=0;
function zombie(x,z){let g=new THREE.Group();let skin=mat(0x557b70);let torso=new THREE.Mesh(new THREE.BoxGeometry(.62,.9,.38),skin);torso.position.y=.8;g.add(torso);let h=new THREE.Mesh(new THREE.SphereGeometry(.29,12,10),mat(0x9ce5ae));h.position.y=1.45;g.add(h);let eye=new THREE.Mesh(new THREE.SphereGeometry(.055,8,8),mat(0xff275d,2));eye.position.set(-.1,1.48,.25);g.add(eye);g.position.set(x,0,z);scene.add(g);enemies.push({g,hp:2,shot:0})}
function gate(z,label,good){let g=new THREE.Group();let m=mat(good?0x4bdbb0:0xff4e91,1.5);let a=new THREE.Mesh(new THREE.BoxGeometry(2.5,2.8,.15),m);a.position.y=1.4;g.add(a);let inner=new THREE.Mesh(new THREE.BoxGeometry(2.25,2.55,.2),mat(0x11142b));inner.position.set(0,1.4,.04);g.add(inner);g.position.set(label==='×2'?2.7:-2.7,0,z);scene.add(g);gates.push({g,label,good,z,used:false})}
function updateHUD(){document.querySelector('#level').textContent=level;document.querySelector('#gems').textContent=gems;document.querySelector('#squad').textContent=squad;document.querySelector('#wave').textContent=wave}
function addAlly(){if(squad>=18)return;squad++;let x=((squad-1)%5-2)*.55;allies.push(soldier(x,.4+Math.floor((squad-1)/5)*.55));updateHUD()}
function reset(){for(let a of allies.slice(1))scene.remove(a);allies=[player];for(let e of enemies)scene.remove(e.g);enemies=[];for(let g of gates)scene.remove(g.g);gates=[];for(let b of bullets)scene.remove(b);bullets=[];squad=1;progress=0;spawn=0;gateAt=0;player.position.set(0,0,2);updateHUD()}
function start(){reset();running=true;paused=false;document.querySelector('#overlay').classList.add('hide');document.querySelector('#message').textContent='Seret kiri / kanan • Auto attack aktif'}
document.querySelector('#start').onclick=start;
document.querySelector('#pause').onclick=()=>{if(!running)return;paused=!paused;document.querySelector('#pause').textContent=paused?'▶':'Ⅱ';document.querySelector('#message').textContent=paused?'PAUSED':'Seret kiri / kanan untuk bergerak'};
let targetX=0,down=false,lastX=0;
renderer.domElement.addEventListener('pointerdown',e=>{down=true;lastX=e.clientX});
renderer.domElement.addEventListener('pointermove',e=>{if(down){targetX=THREE.MathUtils.clamp(targetX+(e.clientX-lastX)/innerWidth*12,-4.8,4.8);lastX=e.clientX}});
addEventListener('pointerup',()=>down=false);
function shoot(){if(enemies.length===0)return;let e=enemies[0];let start=new THREE.Vector3(player.position.x,.9,player.position.z-0.2);let end=e.g.position.clone().add(new THREE.Vector3(0,1,0));let d=end.clone().sub(start);let mesh=new THREE.Mesh(new THREE.SphereGeometry(.08,8,8),new THREE.MeshBasicMaterial({color:0x9d5cff}));mesh.position.copy(start);scene.add(mesh);bullets.push({m:mesh,d:d.normalize(),life:0,target:e});}
let shotTimer=0;
function loop(t){requestAnimationFrame(loop);let dt=Math.min((t-last)/1000,.04);last=t;if(running&&!paused){progress+=dt*7;player.position.x=THREE.MathUtils.lerp(player.position.x,targetX,.12);player.position.z=2+Math.sin(t*.004)*.08;camera.position.x=THREE.MathUtils.lerp(camera.position.x,player.position.x*.25,.04);camera.lookAt(player.position.x*.2,.5,-5);
for(let a=1;a<allies.length;a++){let row=Math.floor((a-1)/5),col=(a-1)%5-2;allies[a].position.x=THREE.MathUtils.lerp(allies[a].position.x,player.position.x+col*.65,.1);allies[a].position.z=THREE.MathUtils.lerp(allies[a].position.z,player.position.z+1+row*.65,.1)}
shotTimer+=dt;if(shotTimer>.55){shotTimer=0;shoot()}
for(let b of bullets){b.m.position.addScaledVector(b.d,dt*17);b.life+=dt;if(b.target&&b.target.g.parent&&b.m.position.distanceTo(b.target.g.position.clone().add(new THREE.Vector3(0,1,0)))<.65){b.target.hp--;if(b.target.hp<=0){scene.remove(b.target.g);enemies=enemies.filter(x=>x!==b.target);gems+=5;updateHUD()}b.life=3}}
bullets=bullets.filter(b=>{if(b.life>2){scene.remove(b.m);return false}return true});
for(let e of enemies){e.g.position.z+=dt*1.8;if(e.g.position.z>player.position.z+1){scene.remove(e.g);e.hp=0}}
enemies=enemies.filter(e=>e.hp>0);
spawn+=dt;if(spawn>2.3&&enemies.length<7){spawn=0;zombie((Math.random()-.5)*8,-23-Math.random()*5)}
gateAt+=dt;if(gateAt>5.5&&gates.length===0){gateAt=0;gate(-13,'+3',true);gate(-13,'×2',true)}
for(let q of gates){q.g.position.z+=dt*5;if(!q.used&&q.g.position.z>player.position.z-1&&q.g.position.z<player.position.z+1&&Math.abs(q.g.position.x-player.position.x)<2){q.used=true;if(q.label==='+3'){addAlly();addAlly();addAlly()}else{for(let i=0;i<Math.min(squad,8);i++)addAlly()}gems+=3;updateHUD()}}
gates=gates.filter(q=>{if(q.g.position.z>7){scene.remove(q.g);return false}return true});
if(progress>35){progress=0;wave++;level++;gems+=20;updateHUD();document.querySelector('#message').textContent='WAVE CLEAR! +20 SHADOW COIN';setTimeout(()=>{if(running)document.querySelector('#message').textContent='Seret kiri / kanan • Auto attack aktif'},1200)}
}
renderer.render(scene,camera)}
requestAnimationFrame(loop);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
