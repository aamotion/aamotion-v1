/**
 * aamotion Pro Example Story (story.example.js)
 * Template siap pakai & smoke-test 2 shot (6 detik) dengan:
 * - MC wajib (mc_almamater) hadir di 100% shot
 * - Kamera Medium-Wide + autoPullbackZ
 * - Lantai anti Z-fighting (makePlatform) + bukit organik + pohon + papan diegetik anti-mirror
 * - Subtitle word-by-word putih murni + outline hitam
 */

export function buildStory(ctx) {
  const {
    THREE,
    DECK,
    makeToonMat,
    makeMC,
    makeActor,
    makePlatform,
    makeOrganicHill,
    makeCloud,
    makeLushTree,
    makeBoardTex,
    addMesh,
    idle,
    blinkAt,
  } = ctx;

  // Shared cel-shaded materials
  const grassTop = makeToonMat('#6db35a');
  const earthBase = makeToonMat('#7c5d3b');
  const hillMat1 = makeToonMat('#5aa34c');
  const hillMat2 = makeToonMat('#4d8e41');
  const trunkMat = makeToonMat('#6e4b30');
  const leafMat1 = makeToonMat('#448e3b');
  const leafMat2 = makeToonMat('#5bb24a');
  const cloudMat = makeToonMat('#ffffff');

  const sandTop = makeToonMat('#d4a373');
  const sandBase = makeToonMat('#7f5539');
  const duneMat = makeToonMat('#b07d52');

  // ---------------- SHOT 1: Opening Hook (0.0s - 3.0s) ----------------
  const shot1Group = new THREE.Group();
  makePlatform(shot1Group, 0, 0, 26, 20, grassTop, earthBase);
  makeOrganicHill(shot1Group, -8.5, -8.5, 5.5, 2.2, 4.5, hillMat1);
  makeOrganicHill(shot1Group, 8.2, -9.0, 6.0, 2.6, 5.0, hillMat2);
  makeLushTree(shot1Group, -4.8, -3.5, 1.15, trunkMat, leafMat1, leafMat2);
  makeLushTree(shot1Group, 4.9, -4.0, 1.05, trunkMat, leafMat1, leafMat2);
  const cloud1 = makeCloud(shot1Group, -4.0, DECK + 6.2, -11.0, 1.2, cloudMat);
  const cloud2 = makeCloud(shot1Group, 4.5, DECK + 6.8, -12.5, 1.0, cloudMat);

  // Diegetic sign board (auto-wrapped, non-mirrored!)
  const boardTex = makeBoardTex(512, 320, {
    bg: '#1e293b',
    border: '#7ec8f2',
    title: 'AAMOTION PRO',
    subtitle: '3D TOON ENGINE',
    lines: ['Kamera Medium-Wide', 'Subtitle Putih Per Kata', 'Zero-Bug QA Gate'],
    titleCol: '#ffd84d',
    textCol: '#ffffff',
  });
  const boardMesh = addMesh(
    shot1Group,
    new THREE.BoxGeometry(2.6, 1.65, 0.14),
    new THREE.MeshToonMaterial({ map: boardTex }),
    2.2, DECK + 1.45, -1.6
  );
  boardMesh.userData.collidable = true;
  boardMesh.name = 'InfoBoard';

  // Mandatory MC (baju putih + jaket almamater biru muda)
  const mc1 = makeMC({ x: -1.15, y: DECK, z: 0.4, seed: 3 });
  shot1Group.add(mc1.group);

  // ---------------- SHOT 2: Sunset Reveal (3.0s - 6.0s) ----------------
  const shot2Group = new THREE.Group();
  makePlatform(shot2Group, 0, 0, 26, 20, sandTop, sandBase);
  makeOrganicHill(shot2Group, -7.5, -8.0, 6.0, 2.4, 4.8, duneMat);
  makeOrganicHill(shot2Group, 7.8, -8.5, 6.5, 2.8, 5.2, duneMat);

  const mc2 = makeMC({ x: -1.35, y: DECK, z: 0.5, seed: 3 });
  const buddy = makeActor('historian', { name: 'Historian', x: 1.55, y: DECK, z: 0.3, seed: 9 });
  shot2Group.add(mc2.group, buddy.group);

  // Sample word timings for pure-white word-by-word subtitles
  const words = [
    { w: 'Pernah', s: 0.15, e: 0.48 },
    { w: 'bayangin', s: 0.50, e: 0.92 },
    { w: 'bikin', s: 0.94, e: 1.24 },
    { w: 'animasi', s: 1.26, e: 1.68 },
    { w: 'tiga', s: 1.70, e: 2.00 },
    { w: 'dimensi', s: 2.02, e: 2.55 },
    { w: 'yang', s: 3.10, e: 3.35 },
    { w: 'jernih', s: 3.38, e: 3.78 },
    { w: 'tanpa', s: 3.80, e: 4.15 },
    { w: 'bug', s: 4.18, e: 4.55 },
    { w: 'sama', s: 4.58, e: 4.95 },
    { w: 'sekali?', s: 4.98, e: 5.65 },
  ];

  return {
    duration: 6.0,
    words,
    shots: [
      {
        name: 'shot_1_hook',
        start: 0.0,
        end: 3.0,
        lighting: 'daylight_crisp',
        group: shot1Group,
        focus: [0.4, DECK + 1.35, 0.0],
        spanW: 4.8,
        camKeys: [
          { t: 0.0, pos: [0.4, DECK + 2.2, 10.6], look: [0.4, DECK + 1.35, 0.0], fov: 44 },
          { t: 3.0, pos: [0.8, DECK + 2.0, 9.8], look: [0.4, DECK + 1.35, 0.0], fov: 44 },
        ],
        update({ t, f, mouthAmp, camera }) {
          const id = idle(f, 1);
          mc1.draw({
            expr: 'grin',
            L: 'hip',
            R: 'point',
            bob: id.bob,
            headTilt: id.headTilt,
            blink: blinkAt(f, 1),
            mouthOpen: mouthAmp,
            facing: 0.25,
          });
          mc1.setReaction('idea', t);
          mc1.faceCamera(camera);
          cloud1.position.x = -4.0 + Math.sin(t * 0.4) * 0.6;
          cloud2.position.x = 4.5 + Math.cos(t * 0.35) * 0.5;
        },
      },
      {
        name: 'shot_2_reveal',
        start: 3.0,
        end: 6.0,
        lighting: 'golden_sunset',
        group: shot2Group,
        focus: [0.1, DECK + 1.35, 0.4],
        spanW: 4.6,
        camKeys: [
          { t: 3.0, pos: [0.1, DECK + 2.1, 10.4], look: [0.1, DECK + 1.35, 0.4], fov: 44 },
          { t: 6.0, pos: [-0.3, DECK + 2.0, 9.6], look: [0.1, DECK + 1.35, 0.4], fov: 44 },
        ],
        update({ t, f, mouthAmp, camera }) {
          const id1 = idle(f, 2);
          mc2.draw({
            expr: 'smile',
            L: 'wave',
            R: 'hip',
            wv: t * 8,
            bob: id1.bob,
            headTilt: id1.headTilt,
            blink: blinkAt(f, 2),
            mouthOpen: mouthAmp,
            facing: 0.2,
          });
          mc2.setReaction('sparkle', t);
          mc2.faceCamera(camera);

          const id2 = idle(f, 5);
          buddy.draw({
            expr: 'grin',
            L: 'thumb',
            R: 'hang',
            bob: id2.bob,
            headTilt: id2.headTilt,
            blink: blinkAt(f, 5),
            facing: -0.25,
          });
          buddy.faceCamera(camera);
        },
      },
    ],
  };
}
