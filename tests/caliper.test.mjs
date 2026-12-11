import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rig, vec, jacobian } from '../engine/rigs.js';

const meta = JSON.parse(readFileSync(new URL('../public/models/dial-caliper.json', import.meta.url)));
const model = rig('dial-caliper', meta);
const wheel = model.parts['/Caliper/Carriage/ThumbRoll'];
const pointer = model.parts['/Caliper/Carriage/Indicator/Pointer'];
const hub = vec(...meta.origins['/Caliper/Carriage/ThumbRoll']);
const rack = meta.boxes.base.find(row => row[2] === 'Teeth');
const contactY = (rack[0][1] + rack[1][1]) / 2;

test('the roller has zero tangential speed against the fixed rack throughout travel', () => {
  for (const travel of [0, .0001, .027, .076, .149, .15]) {
    wheel.c.q = travel;
    const contact = vec(hub.x + travel, contactY, (rack[0][2] + rack[1][2]) / 2);
    const rest = contact.applyMatrix4(wheel.pose().invert());
    assert.ok(jacobian(wheel, wheel.c, rest).length() < 1e-6);
    assert.ok(hub.clone().applyMatrix4(wheel.pose()).distanceTo(hub.clone().add(vec(travel))) < 1e-9);
  }
});

test('tangential force on the exposed wheel drives the same jaw and calibrated dial both ways', () => {
  const jaw = model.parts['/Caliper/Carriage'];
  assert.equal(jaw.c, wheel.c);
  assert.equal(pointer.c, jaw.c);
  for (const sign of [1, -1]) {
    const start = .05;
    wheel.c.q = start;
    wheel.c.v = 0;
    const rest = vec(hub.x + start, hub.y - .0051, hub.z).applyMatrix4(wheel.pose().invert());
    const pointerCenter = vec(...meta.origins['/Caliper/Carriage/Indicator/Pointer']);
    const marker = pointerCenter.clone().add(vec(.01));
    const bearing = () => marker.clone().applyMatrix4(pointer.pose()).sub(pointerCenter.clone().add(vec(jaw.c.q)));
    const before = bearing();
    wheel.c.force = jacobian(wheel, wheel.c, rest).dot(vec(.1 * sign));
    model.step(1 / 120);
    const delta = jaw.c.q - start;
    assert.ok(sign * delta > 0);
    const after = bearing();
    const angle = Math.atan2(before.x * after.y - before.y * after.x, before.dot(after));
    assert.ok(Math.abs(angle + delta * 2 * Math.PI / .00254) < 1e-9);
  }
});
