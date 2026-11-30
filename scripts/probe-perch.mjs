import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const server = await createServer({
  configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'silent',
});

try {
  const { createGarden } = await server.ssrLoadModule('/src/world/garden.ts');
  const { createBee } = await server.ssrLoadModule('/src/controllers/bee.ts');
  const { ControlInput } = await server.ssrLoadModule('/src/controllers/input.ts');
  const { Raycaster, Vector3 } = await server.ssrLoadModule('three');
  const garden = createGarden(true);
  garden.scene.updateMatrixWorld(true);
  const { perches, bounds, scene } = garden;
  const hero = perches[0];
  const second = perches[1];
  assert(hero && second, 'Both primary heads export a perch');

  for (const perch of perches) {
    const offset = perch.eye.clone().sub(perch.look);
    const along = offset.dot(perch.up);
    console.log(
      `perch look=${fmt(perch.look)} eye=${fmt(perch.eye)} up=${fmt(perch.up)} along=${along.toFixed(4)}`,
    );
    assert(Math.abs(along - 0.077) < 1e-4, `Eye sits 77 mm out on the head axis (${along})`);
    assert(Math.abs(perch.up.length() - 1) < 1e-4, 'Perch axis is a unit vector');
    const hit = firstHit(scene, perch.eye, perch.look, Raycaster, Vector3);
    console.log(`hit distance=${hit.toFixed(4)}`);
    assert(hit > 0.0022, `The view ray clears the near plane before the disk (${hit})`);
  }

  const opening = createBee(perches);
  const input = new ControlInput();
  input.requestLand();
  opening.update(1 / 60, input, 0, perches, bounds, true);
  console.log(`opening-landed=${opening.landed} at=${fmt(opening.pose.position)}`);
  assert.equal(opening.landed, true, 'The opening pose lands under reduced motion');
  assert(opening.pose.position.distanceTo(hero.eye) < 1e-3, 'Reduced motion snaps onto the hero eye');

  const eased = createBee(perches);
  const easeInput = new ControlInput();
  easeInput.requestLand();
  eased.update(1 / 60, easeInput, 0, perches, bounds, false);
  assert.equal(eased.landed, false, 'The settle does not count as landed on the press');
  let arrived = null;
  for (let step = 1; step <= 40; step += 1) {
    eased.update(1 / 60, easeInput, step / 60, perches, bounds, false);
    if (eased.landed && !arrived) arrived = eased.pose.position.clone();
  }
  console.log(`eased-landed=${eased.landed} at=${fmt(arrived ?? eased.pose.position)}`);
  assert(arrived, 'The half-second settle finishes landed');
  assert(arrived.distanceTo(hero.eye) < 1e-3, 'The settle ends on the hero eye');

  const far = createBee(perches);
  const farFrom = far.pose.position.clone();
  far.pose.position.set(2.1, 1.2, 2.4);
  farFrom.copy(far.pose.position);
  const farInput = new ControlInput();
  farInput.requestLand();
  far.update(1 / 60, farInput, 0, perches, bounds, true);
  console.log(`far-landed=${far.landed} moved=${far.pose.position.distanceTo(farFrom).toFixed(6)}`);
  assert.equal(far.landed, false, 'A press from across the court does not land');
  assert(far.pose.position.distanceTo(farFrom) < 1e-6, 'A refused press does not move the bee');

  const away = createBee(perches);
  away.pose.yaw += Math.PI;
  const awayFrom = away.pose.position.clone();
  const awayInput = new ControlInput();
  awayInput.requestLand();
  away.update(1 / 60, awayInput, 0, perches, bounds, true);
  console.log(`away-landed=${away.landed} moved=${away.pose.position.distanceTo(awayFrom).toFixed(6)}`);
  assert.equal(away.landed, false, 'A press while facing away does not land');
  assert(away.pose.position.distanceTo(awayFrom) < 1e-6, 'Facing away does not move the bee');

  for (const control of ['forward', 'lift', 'strafe']) {
    const bee = createBee(perches);
    const stick = new ControlInput();
    stick.requestLand();
    bee.update(1 / 60, stick, 0, perches, bounds, true);
    const before = bee.pose.position.clone();
    stick[control] = 1;
    bee.update(1 / 60, stick, 0, perches, bounds, true);
    const outward = bee.pose.position.clone().sub(before).dot(hero.up);
    console.log(`reduced-${control} landed=${bee.landed} outward=${outward.toFixed(4)}`);
    assert.equal(bee.landed, false, `Reduced-motion ${control} clears the perch`);
    assert(outward > 0.05, `Reduced-motion ${control} moves outward (${outward})`);
  }

  const flying = createBee(perches);
  const thrust = new ControlInput();
  thrust.requestLand();
  flying.update(1 / 60, thrust, 0, perches, bounds, true);
  thrust.forward = 1;
  let minAxial = axial(flying.pose.position, hero);
  for (let step = 0; step < 90; step += 1) {
    flying.update(1 / 60, thrust, step / 60, perches, bounds, false);
    minAxial = Math.min(minAxial, axial(flying.pose.position, hero));
  }
  const endAxial = axial(flying.pose.position, hero);
  console.log(`thrust-fly minAxial=${minAxial.toFixed(4)} endAxial=${endAxial.toFixed(4)}`);
  assert(minAxial > 0.05, `Thrust stays outside the floret tips (${minAxial})`);
  assert(endAxial > 0.077, `Thrust increases distance along the head axis (${endAxial})`);
} finally {
  await server.close();
}

function firstHit(scene, eye, look, Raycaster, Vector3) {
  const raycaster = new Raycaster();
  const direction = new Vector3().copy(look).sub(eye).normalize();
  raycaster.set(eye, direction);
  const hit = raycaster.intersectObject(scene, true).find((item) => item.object.userData.hair !== true);
  return hit ? hit.distance : Number.POSITIVE_INFINITY;
}

function axial(position, perch) {
  return position.clone().sub(perch.look).dot(perch.up);
}

function fmt(value) {
  return `(${value.x.toFixed(3)},${value.y.toFixed(3)},${value.z.toFixed(3)})`;
}
