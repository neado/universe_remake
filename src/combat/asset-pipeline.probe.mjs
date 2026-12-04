import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { classifyClips, findBoneSockets, findCraftBindings } from './asset-pipeline.js';

// 1. Verify clip classification across Mixamo, FPS arms, and Blender conventions
{
  const fpsClips = classifyClips([
    'grip_vgrip',
    'reload_ak74_empty',
    'reload_m4a1_tactical',
    'reload_p226_tactical',
  ]);
  assert.equal(fpsClips.idle, 'grip_vgrip');
  assert.equal(fpsClips.reload, 'reload_m4a1_tactical');
  assert.equal(fpsClips.reloadSidearm, 'reload_p226_tactical');

  const mixamoClips = classifyClips([
    'Rifle Idle',
    'Walking',
    'Rifle Run',
    'Firing Rifle',
    'Reloading',
    'Evade_Dash',
  ]);
  assert.equal(mixamoClips.idle, 'Rifle Idle');
  assert.equal(mixamoClips.walk, 'Walking');
  assert.equal(mixamoClips.run, 'Rifle Run');
  assert.equal(mixamoClips.fire, 'Firing Rifle');
  assert.equal(mixamoClips.reload, 'Reloading');
  assert.equal(mixamoClips.dash, 'Evade_Dash');
}

// 2. Verify bone socket discovery
{
  const mixamoBones = findBoneSockets([
    'mixamorigHips',
    'mixamorigSpine2',
    'mixamorigHead',
    'mixamorigRightHand',
    'mixamorigLeftHand',
  ]);
  assert.equal(mixamoBones.hips, 'mixamorigHips');
  assert.equal(mixamoBones.chest, 'mixamorigSpine2');
  assert.equal(mixamoBones.rightHand, 'mixamorigRightHand');

  const fpsRigBones = findBoneSockets([
    'ReloadArmsSkeleton',
    'L_arm_01',
    'R_arm_024',
    'WeaponRoot',
  ]);
  assert.equal(fpsRigBones.root, 'ReloadArmsSkeleton');
  assert.equal(fpsRigBones.rightHand, 'R_arm_024');
  assert.equal(fpsRigBones.leftHand, 'L_arm_01');
  assert.equal(fpsRigBones.weaponRoot, 'WeaponRoot');
}

// 3. Verify EX-27 craft binding discovery
{
  const craft = findCraftBindings(
    ['Fuselage', 'Sensor_Dish_Gimbal', 'Left_Engine_Nacelle', 'Right_Engine_Nacelle'],
    ['Hull_Ivory', 'Wing_Radiator_Louver'],
  );
  assert.equal(craft.sensorDish, 'Sensor_Dish_Gimbal');
  assert.deepEqual(craft.engines, ['Left_Engine_Nacelle', 'Right_Engine_Nacelle']);
  assert.deepEqual(craft.radiators, ['Wing_Radiator_Louver']);
}

// 4. Static guard: confirm ZERO files in src/combat/ import legacy procedural character/craft/fps models
{
  const combatDir = resolve('src/combat');
  const files = await readdir(combatDir);
  const forbiddenImport = /(?:import|from)\s+['"][^'"]*(?:nms-player|fps-viewmodel|starfleet-craft)\.js['"]/;
  for (const f of files) {
    if (!f.endsWith('.js') && !f.endsWith('.mjs')) continue;
    const text = await readFile(resolve(combatDir, f), 'utf8');
    assert.equal(forbiddenImport.test(text), false, `${f} must not import legacy procedural models`);
  }
}

console.log(JSON.stringify({
  status: 'PASS',
  groups: 4,
  checkedAt: new Date().toISOString(),
  note: 'GLB asset pipeline classifiers, bone/craft socket matchers, and zero-legacy-model static guard all passed',
}, null, 2));
