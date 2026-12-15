import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { lunarObserverGeometry, lunarEarthLitFraction, lunarStarlight } from './lunar-observer.js';
import { createExpeditionSky, getExpeditionBiome } from './surface-expedition.js';
const degrees = x => x*180/Math.PI;
const luna = getExpeditionBiome('ATLAS-7:moon');
const makeEarth = radius => new THREE.Mesh(
  new THREE.SphereGeometry(radius,16,10),
  new THREE.ShaderMaterial({
    uniforms:{uLight:{value:new THREE.Vector3(1,0,0)}},
    fragmentShader:'varying vec3 vWorldPos; varying vec3 vDirection; void main() {\n        vec3 v = normalize(vDirection); gl_FragColor = vec4(v,1.); }',
  }),
);

test('observer geometry has mean 1.9° Earth; near, grazing and far sites differ',()=>{
 const near=lunarObserverGeometry();
 assert.equal(near.siteKind,'near-side-training-site');
 assert.ok(near.visible);
 assert.ok(degrees(near.elevation)>14 && degrees(near.elevation)<16);
 assert.ok(degrees(near.angularRadius)*2>1.85 && degrees(near.angularRadius)*2<1.95);
 const facing=lunarObserverGeometry({latitudeDeg:0,longitudeDeg:0});
 assert.equal(facing.siteKind,'provided-observer-site');
 assert.ok(degrees(facing.elevation)>89.9);
 const graze=lunarObserverGeometry({latitudeDeg:0,longitudeDeg:90.1});
 assert.ok(graze.elevation<0 && graze.visible,'upper limb can clear a grazing horizon');
 const far=lunarObserverGeometry({latitudeDeg:0,longitudeDeg:135});
 assert.ok(far.elevation<-.7 && !far.visible);
 assert.ok(!lunarObserverGeometry({latitudeDeg:0,longitudeDeg:180}).visible);
 assert.equal(lunarObserverGeometry({latitudeDeg:91,longitudeDeg:0}).siteKind,'near-side-training-site');
});

test('Earth phase uses the local sun; night stars are exposure-gated',()=>{
 const geometry=lunarObserverGeometry(),v=new THREE.Vector3().fromArray(geometry.direction);
 const anti=v.clone().negate(),quad=v.clone().cross(new THREE.Vector3(0,1,0)).normalize();
 assert.ok(lunarEarthLitFraction(geometry.direction,v)<1e-12);
 assert.ok(Math.abs(lunarEarthLitFraction(geometry.direction,quad)-.5)<1e-12);
 assert.ok(lunarEarthLitFraction(geometry.direction,anti)>.999999);
 assert.equal(lunarStarlight(.67,0),0);
 assert.equal(lunarStarlight(.06,0),0);
 assert.ok(lunarStarlight(-.80,0)>.7 && lunarStarlight(.67,125)>.75);
});

test('the real lunar path clips Earth by site horizon; Mars, Earth and namesakes retain existing sky',()=>{
 const near=createExpeditionSky(luna,{observerId:'moon',lunarEarthFactory:makeEarth});
 assert.match(near.children[0].material.fragmentShader,/#define LUNAR_OBSERVER/);
 const earth=near.getObjectByName('lunar-observer-earth');
 assert.ok(earth && earth.material.depthWrite);
 assert.match(earth.material.fragmentShader,/if \(vWorldPos\.y < uLunarHorizonY\) discard/);
 near.position.y=47;
 near.userData.skyUniforms.uSunDirection.value.set(.3,.4,.5).normalize();
 assert.equal(near.userData.updateObserver(50,0),0);
 assert.equal(earth.material.uniforms.uLunarHorizonY.value,47);
 assert.ok(earth.material.uniforms.uLight.value.equals(near.userData.skyUniforms.uSunDirection.value));
 const far=createExpeditionSky(luna,{observerId:'moon',lunarObserverSite:{latitudeDeg:10,longitudeDeg:143},
   lunarEarthFactory:()=>assert.fail('must not allocate Earth on lunar far side')});
 assert.equal(far.children.length,1);
 assert.equal(far.userData.lunarObserver.visible,false);
 for(const [id,b] of [['mars',getExpeditionBiome('ATLAS-7:mars',true)],['earth',getExpeditionBiome('ATLAS-7:earth')],['procedural-moon',luna]]) {
   const control=createExpeditionSky(b,{observerId:id,lunarEarthFactory:()=>assert.fail('non-lunar earth')});
   assert.ok(!control.getObjectByName('lunar-observer-earth'));
   assert.equal(control.userData.lunarObserver,undefined);
 }
 const source=readFileSync(new URL('../scene.js',import.meta.url),'utf8');
 assert.match(source,/const isLuna = target\?\.id === 'moon' && target\.isMoon && !target\.procedural\s+&& \(target\.systemId \?\? this\.state\.systemSpec\?\.id \?\? 'sol'\) === 'sol';/);
 assert.match(source,/observerId: isMars \? 'mars' : isLuna \? 'moon' : null/);
});
