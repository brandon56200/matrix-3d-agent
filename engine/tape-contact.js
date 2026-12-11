import {Box3, Ray, Vector3} from 'three';

const halfTab = new Vector3(.006, .0015, .02);
const clearance = .00015;

// Sweep the rectangular pull tab between solver ticks so a fast drag cannot
// skip the thin bench. Keep its tangent velocity when it contacts a face.
export function constrainTapeTab(body, previous, surface, floor) {
  const end = new Vector3().copy(body.position);
  const box = surface.clone().expandByVector(halfTab);
  const motion = end.clone().sub(previous);
  const length = motion.length();
  const inside = box.containsPoint(previous);
  let hit;
  if (inside && box.containsPoint(end)) hit = end;
  if (!inside && length > 0) {
    const point = new Ray(previous, motion.divideScalar(length)).intersectBox(box, new Vector3());
    if (point && point.distanceTo(previous) <= length) hit = point;
  }
  if (hit) {
    let nearest = Infinity, axis, side;
    for (const key of ['x','y','z']) for (const face of ['min','max']) {
      const distance = Math.abs(hit[key] - box[face][key]);
      if (distance < nearest) { nearest = distance; axis = key; side = face; }
    }
    const sign = side === 'min' ? -1 : 1;
    body.position[axis] = box[side][axis] + sign * clearance;
    if (body.velocity[axis] * sign < 0) body.velocity[axis] = 0;
    body.aabbNeedsUpdate = true;
  }
  if (body.position.y < floor + halfTab.y) {
    body.position.y = floor + halfTab.y;
    body.velocity.y = Math.max(0, body.velocity.y);
    body.aabbNeedsUpdate = true;
  }
}

// The ribbon spans +/- 20 mm along Z. Route its center outside that
// envelope so both sides clear the bench, including at a corner.
export function tapePath(tape, surface) {
  const eye = tape.eye, end = new Vector3().copy(tape.body.position);
  const box = new Box3().copy(surface).expandByVector(new Vector3(clearance, clearance, halfTab.z + clearance));
  const direct = [eye,end];
  if (end.y >= box.max.y) { tape.edge = null; return direct; }
  const direction = end.clone().sub(eye);
  const atTop = eye.clone().addScaledVector(direction, (box.max.y - eye.y) / direction.y);
  if (['x','z'].some(axis => atTop[axis] < box.min[axis] || atTop[axis] > box.max[axis])) {
    tape.edge = null;
    return direct;
  }
  let exit = Infinity, edge = tape.edge;
  for (const axis of ['x','z']) {
    const side = direction[axis] < 0 ? 'min' : 'max';
    const fraction = (box[side][axis] - eye[axis]) / direction[axis];
    if (fraction >= 0 && fraction <= 1 && fraction < exit) {
      exit = fraction;
      edge = {axis,side};
    }
  }
  if (!edge) {
    let nearest = Infinity;
    for (const axis of ['x','z']) for (const side of ['min','max']) {
      const distance = Math.abs(end[axis]-box[side][axis]);
      if (distance < nearest) { nearest=distance; edge={axis,side}; }
    }
  }
  tape.edge = edge;
  const corner = eye.clone().lerp(end, Math.min(exit,1)).clamp(box.min,box.max);
  corner[edge.axis] = box[edge.side][edge.axis];
  corner.y = box.max.y;
  const points = [eye,corner];
  if (exit > 1 && end.y <= box.min.y) points.push(corner.clone().setY(box.min.y));
  points.push(end);
  return points;
}

export const tapeRadius = .053;
export const initialTapeLength = .029;

// Solve a unilateral length limit. The reel and tab share the correction
// according to their effective masses; slack tape exerts no restoring force.
export function settleTape(tape, reel, setting, previous, held, dt) {
  const {body} = tape, bench = setting.worktop;
  constrainTapeTab(body, previous, bench, setting.floor);
  const onBench = body.position.x >= bench.min.x && body.position.x <= bench.max.x &&
    body.position.z >= bench.min.z && body.position.z <= bench.max.z &&
    Math.abs(body.position.y - bench.max.y - halfTab.y) < .0007;
  const onFloor = Math.abs(body.position.y - setting.floor - halfTab.y) < .0007;
  const stuck = onBench && !held;
  if (stuck) {
    body.position.x = previous.x;
    body.position.z = previous.z;
    body.velocity.x = body.velocity.z = 0;
    body.aabbNeedsUpdate = true;
  } else if (onFloor && !held) {
    const damping = Math.exp(-30 * dt);
    body.velocity.x *= damping;
    body.velocity.z *= damping;
  }

  const startAngle = reel.q;
  for (let attempt = 0; attempt < 5; attempt++) {
    const path = tapePath(tape, bench);
    const length = path.slice(1).reduce((sum,p,i)=>sum+p.distanceTo(path[i]),0);
    const excess = length - initialTapeLength - tapeRadius * reel.q;
    if (excess < .000005) break;
    const last = path.at(-1), direction = last.clone().sub(path.at(-2)).normalize();
    if (stuck) { direction.x = 0; direction.z = 0; }
    if ((onBench || onFloor) && direction.y > 0) direction.y = 0;
    const mobility = direction.lengthSq() / body.mass;
    const reelMobility = reel.q < reel.hi ? tapeRadius ** 2 / reel.m : 0;
    if (mobility + reelMobility === 0) break;
    const payout = Math.min((reel.hi-reel.q)*tapeRadius, excess*reelMobility/(mobility+reelMobility));
    reel.q += payout/tapeRadius;
    if (mobility > 0) {
      const next = last.clone().addScaledVector(direction,-(excess-payout)/(mobility*body.mass));
      body.position.copy(next);
      constrainTapeTab(body,last,bench,setting.floor);
      body.velocity.x += (body.position.x-last.x)/dt;
      body.velocity.y += (body.position.y-last.y)/dt;
      body.velocity.z += (body.position.z-last.z)/dt;
      body.aabbNeedsUpdate = true;
    }
  }
  reel.v = Math.min(reel.rate, reel.v + (reel.q-startAngle)/dt);
}
