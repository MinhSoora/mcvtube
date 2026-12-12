// Camera placement correction. A webcam that sits to the side of / above / below the screen sees a
// face that is looking straight ahead as turned or tilted. The three angles (degrees, YXZ order, set
// in Tracking) describe where the camera really is; the face and arm tracking results are rotated
// by it so "looking at the screen" reads as straight.
import * as THREE from 'three';

const _e = new THREE.Euler();
/** Quaternion for the tracking settings' camYaw / camPitch / camRoll (degrees). */
export function camQuat(tr, out = new THREE.Quaternion()) {
  const r = THREE.MathUtils.degToRad;
  return out.setFromEuler(_e.set(r(tr.camPitch || 0), r(tr.camYaw || 0), r(tr.camRoll || 0), 'YXZ'));
}
/** The same rotation for MediaPipe pose-world space (y down, z away), which is the head space turned 180° about x. */
export function camQuatPose(tr, out = new THREE.Quaternion()) {
  camQuat(tr, out);
  out.y = -out.y; out.z = -out.z;
  return out;
}
