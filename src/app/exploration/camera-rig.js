// Plain language:
//   Frame the player, conversations, workbench and lookout as the scene changes.
// Technical role:
//   Keep camera smoothing, collision probes and temporary vectors in one rig per session.
//   Return the adjusted input yaw and expose the smoothed bearing to encounters.

import * as THREE from 'three';
import { createCameraObstruction } from './camera-obstruction.js';
import { createConversationCamera } from './conversation-camera.js';
import { lookoutCamera } from './lookout-panorama.js';
import { TOWER } from './tower-state.js';

export function createCameraRig({ world, camera, actor, position, shadow, initialYaw, $ }) {
  const combatAim = new THREE.Vector3();
  const focus = new THREE.Vector3(),
    desired = new THREE.Vector3(),
    cameraOffset = new THREE.Vector3(0, 1.55, 0);
  let cameraYaw = initialYaw,
    lookoutTime = 0;
  const followOffset = new THREE.Vector3(),
    cameraObstruction = createCameraObstruction(world);
  const conversationCamera = createConversationCamera(camera, cameraObstruction);

  function update({
    snap,
    dt,
    yaw,
    pitch,
    distance,
    drag,
    mode,
    shot,
    atLookout,
    lookoutView,
    windowActive,
    guildSpeaker,
    harborSpeaker,
    residentSpeaker,
    stableSpeaker,
    courierView,
    exhibit,
    target,
    guildWizardId,
  }) {
    if (shot) {
      camera.position.copy(shot.position);
      camera.lookAt(shot.target.x, shot.target.y, shot.target.z);
      camera.fov = shot.fov;
      camera.updateProjectionMatrix();
      return yaw;
    }
    const blend = 1 - Math.exp(-10 * dt);
    const panoramic = atLookout && mode === 'briefing' && !!lookoutView;
    const closeConversation = mode === 'briefing' && (stableSpeaker || residentSpeaker || courierView);
    const mirrorView = exhibit?.id === 'borrow-face';
    actor.group.visible = !panoramic && (!exhibit || mirrorView);
    if (!closeConversation || panoramic || exhibit) conversationCamera.reset();
    const fov = panoramic ? lookoutCamera(lookoutView).fov : 55;
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (panoramic) {
      if (windowActive) lookoutTime += dt;
      const { eye, target } = lookoutCamera(lookoutView, lookoutTime);
      camera.position.set(eye.x, eye.y, eye.z);
      camera.lookAt(target.x, target.y, target.z);
      shadow.visible = false;
      return yaw;
    }
    if (exhibit) {
      if (mirrorView) {
        // Stay beside the visitor: both their body and its true reflection remain
        // visible while trying an appearance. The observation card sits at right.
        actor.group.rotation.y = Math.atan2(exhibit.x - position.x, exhibit.z - position.z);
        const narrow = innerWidth <= 650;
        camera.position.set(exhibit.x + 2.1, exhibit.y + 3.1, exhibit.z - 8.1);
        camera.lookAt(exhibit.x - (narrow ? 0 : 1.7), exhibit.y + (narrow ? 1 : 2.65), exhibit.z - 0.7);
        return yaw;
      }
      // Authored, unobstructed workbench views. Keep the object beside its
      // observation card and frame the whole golem, including moving hands.
      const narrow = innerWidth <= 650,
        reach = exhibit.viewDistance ?? (exhibit.id === 'golem' ? 5.6 : 4.3);
      desired.set(
        exhibit.x,
        exhibit.y + (exhibit.eyeY ?? (exhibit.id === 'golem' ? 3.2 : 3.7)),
        exhibit.z + exhibit.front * reach
      );
      focus.set(
        exhibit.x + (narrow ? 0 : exhibit.front * (exhibit.id === 'golem' ? 1.35 : 1.0)),
        exhibit.y + exhibit.aimY - (narrow ? 1.1 : 0),
        exhibit.z
      );
      camera.position.copy(desired);
      camera.lookAt(focus);
      shadow.visible = false;
      return yaw;
    }
    if (closeConversation) {
      const p = closeConversation,
        dialog = $(
          guildSpeaker
            ? 'guild-wizard-dialog'
            : harborSpeaker
              ? 'harbor-dialog'
              : stableSpeaker
                ? 'stable-lesson'
                : residentSpeaker
                  ? 'resident-dialog'
                  : 'taleth-letter-dialog'
        );
      actor.group.rotation.y = Math.atan2(p.x - position.x, p.z - position.z);
      conversationCamera.update({
        hero: actor.group.position,
        speaker: p,
        width: innerWidth,
        height: innerHeight,
        speakerHeight:
          residentSpeaker?.id === 'canerd-sacred-oak'
            ? 4.8
            : guildSpeaker || harborSpeaker || residentSpeaker
              ? 1.95
              : stableSpeaker
                ? 1.4
                : 0.5,
        ...(residentSpeaker?.id === 'canerd-sacred-oak' ? { backWeight: 0.28, sideWeight: 1 } : {}),
        dialogRect: dialog?.querySelector('.tower-dialog-card')?.getBoundingClientRect(),
        ignoreCollider: guildSpeaker
          ? (c) => c.kind === 'guild-wizard' && c.id === guildWizardId()
          : undefined,
      });
      return yaw;
    }
    if (mode === 'chronicle') {
      desired.set(TOWER.x + 7, TOWER.y + 7, TOWER.z + 1);
      if (snap) camera.position.copy(desired);
      else camera.position.lerp(desired, blend);
      camera.lookAt(TOWER.x + 1, TOWER.y + 2, TOWER.z - 6.5);
      return yaw;
    }
    if (target && !drag) {
      const targetYaw = Math.atan2(position.x - target.x, position.z - target.z),
        turn = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw));
      yaw += Math.max(-2 * dt, Math.min(2 * dt, turn * (1 - Math.exp(-6 * dt))));
    }
    const aimWeight =
      target && !drag
        ? Math.min(0.18, 2 / Math.max(0.01, Math.hypot(target.x - position.x, target.z - position.z)))
        : 0;
    const aim = new THREE.Vector3(
      target ? (target.x - position.x) * aimWeight : 0,
      0,
      target ? (target.z - position.z) * aimWeight : 0
    );
    if (snap) combatAim.copy(aim);
    else combatAim.lerp(aim, blend);
    cameraYaw = snap
      ? yaw
      : cameraYaw + Math.atan2(Math.sin(yaw - cameraYaw), Math.cos(yaw - cameraYaw)) * blend;
    focus.copy(actor.group.position).add(cameraOffset);
    desired.set(
      focus.x + Math.sin(cameraYaw) * Math.cos(pitch) * distance,
      focus.y + Math.sin(pitch) * distance,
      focus.z + Math.cos(cameraYaw) * Math.cos(pitch) * distance
    );
    // Keep the same wall-safe probe positions, with one local collision query.
    const clip = cameraObstruction(focus, desired);
    if (clip < 1) desired.lerpVectors(focus, desired, clip);
    desired.y = Math.max(desired.y, world.heightAt(desired.x, desired.z) + 0.6);
    if (snap || desired.distanceTo(focus) < followOffset.length()) followOffset.copy(desired).sub(focus);
    else followOffset.lerp(desired.clone().sub(focus), blend);
    camera.position.copy(focus).add(followOffset);
    camera.position.y = Math.max(
      camera.position.y,
      world.heightAt(camera.position.x, camera.position.z) + 0.6
    );
    camera.lookAt(focus.clone().add(combatAim));
    world.caricasStandards?.updateCamera?.(camera, position);

    return yaw;
  }
  return {
    update,
    bearing: () => cameraYaw,
    resetLookout: () => {
      lookoutTime = 0;
    },
  };
}
