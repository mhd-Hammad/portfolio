// Scene 4 · Act: multi-agent system
// Teaches: a coordinator splits one request across specialist agents. Read-only
// work runs on its own; any change stops at an approval frame until a human presses Confirm.
// Based on his Bank multi-agent project (LangGraph coordinator, MCP servers,
// confirm-before-execute, mock data).
// progress: 0-0.08 request, 0.08-0.2 split into tasks, 0.18-0.34 tasks travel,
// 0.34-0.5 read-only agents finish and report back, 0.42-0.56 the change is
// prepared and stops at the gate, 0.56-0.78 waiting for approval,
// 0.74-0.82 the customer presses Confirm, 0.82-0.95 it executes and reports.
import {
  THREE, palette, f, createStage, floorGrid, contactShadow, paperCard, paperMaterial, textLabel,
  roundRect, wrap, ease, range, lerp, bump, smooth, easeOut, makeCamera, fitAspect, disposeObject, setOpacity, inkLine,
  frameCamera, canvasPlane,
} from './lib/kit-a.js';
import { createRobot, beats } from '../js/robot.js';

export const meta = { id: 4, title: 'Act', sentence: 'Several AI agents split the work, and a human approves every action.' };

const FOV = 34;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const REQUEST = 'Move $200 to savings and send me my March statement.';
const COORD = V(-1.95, 0, 0.35);
const AGENTS = [
  { name: 'Accounts agent', mcp: 'MCP · accounts server', pos: V(-0.55, 0, -1.7), labelY: 1.6, task: 'check balance', result: 'balance read', work: [0.26, 0.38] },
  { name: 'Statements agent', mcp: 'MCP · statements server', pos: V(2.0, 0, -1.2), labelY: 2.0, task: 'get March statement', result: 'statement ready', work: [0.28, 0.44] },
  { name: 'Changes agent', mcp: 'MCP · transfers server', pos: V(0.85, 0, 1.0), labelY: 1.45, labelX: -0.3, task: 'transfer $200', result: 'transfer done', work: [0.3, 0.46], writes: true },
];
const GATE = V(1.95, 0, 1.6);
const CORE = V(3.05, 0, 0.95);

export function createScene({ renderer, character }) {
  const { scene } = createStage(renderer, { shadowExtent: 6, keyPos: [2, 8, 6] });
  const camera = makeCamera(FOV);
  scene.add(floorGrid({ size: 18, step: 0.5, opacity: 0.08 }));
  const cOr = new THREE.Color(palette.accent), cBlue = new THREE.Color(palette.accent2), cMuted = new THREE.Color(palette.muted), cTmp = new THREE.Color();

  // ---- coordinator (the character) ----
  // robot = the coordinator: reads the request, sends tasks out, prepares the change, waits for the customer
  const robot = createRobot(character, {
    name: 'scene4',
    beats: beats([0, 'talk_gesture'], [0.08, 'point'], [0.34, 'talk_gesture'], [0.46, 'type', { think: true }], [0.86, 'present']),
    events: [0.8], // the customer presses Confirm
  });
  robot.root.position.copy(COORD);
  robot.root.rotation.y = 0.85;
  scene.add(robot.root);
  const cs = contactShadow(0.7, 0.4);
  cs.position.set(COORD.x, 0.003, COORD.z);
  scene.add(cs);
  const coordRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.575, 96), new THREE.MeshBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.4, toneMapped: false, depthWrite: false }));
  coordRing.rotation.x = -Math.PI / 2;
  coordRing.position.set(COORD.x, 0.006, COORD.z);
  scene.add(coordRing);
  const coordLab = textLabel('COORDINATOR · LANGGRAPH', { kind: 'mono', weight: 500, height: 0.065, fill: palette.ink, letterSpacing: 0.04 });
  coordLab.position.set(COORD.x, 0.08, COORD.z + 0.75);
  coordLab.rotation.x = -0.6;
  scene.add(coordLab);

  // ---- customer request ----
  const req = paperCard({
    w: 1.9, h: 0.5, depth: 0.02, radius: 0.06, castShadow: false, pxPerUnit: 560,
    draw: (ctx, W, H, s) => {
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = palette.muted;
      ctx.font = f('mono', 0.05 * s, 500);
      ctx.fillText('CUSTOMER', 0.1 * s, 0.12 * s);
      ctx.fillStyle = palette.ink;
      ctx.font = f('text', 0.08 * s, 500);
      wrap(ctx, REQUEST, W - 0.2 * s).forEach((l, i) => ctx.fillText(l, 0.1 * s, 0.25 * s + i * 0.11 * s));
    },
  });
  req.position.set(-2.0, 2.45, 0.55);
  req.rotation.y = 0.25;
  scene.add(req);

  // ---- agents ----
  const agents = AGENTS.map((a, i) => {
    const g = new THREE.Group();
    g.position.copy(a.pos);
    scene.add(g);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.5, 48), paperMaterial(palette.surface));
    ped.position.y = 0.25;
    ped.castShadow = ped.receiveShadow = true;
    const headMat = new THREE.MeshStandardMaterial({ color: palette.accent2, roughness: 0.35, metalness: 0.05 });
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 2), headMat);
    head.position.y = 0.85;
    head.castShadow = true;
    const ringMat = new THREE.MeshBasicMaterial({ color: palette.muted, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.012, 12, 96), ringMat);
    ring.position.y = 0.85;
    ring.rotation.x = Math.PI / 2 - 0.25;
    const state = { status: 'idle' };
    const label = paperCard({
      w: 1.4, h: 0.4, depth: 0.02, radius: 0.05, castShadow: false, pxPerUnit: 560,
      draw: (ctx, W, H, s) => {
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = palette.ink;
        ctx.font = f('display', 0.13 * s);
        ctx.fillText(a.name, 0.08 * s, 0.15 * s);
        ctx.fillStyle = palette.muted;
        ctx.font = f('mono', 0.05 * s, 500);
        ctx.fillText(a.mcp, 0.08 * s, 0.235 * s);
        const st = state.status;
        const col = st === 'working' || st === 'waiting' ? palette.accent : st === 'done' ? palette.accent2 : palette.muted;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(0.1 * s, 0.318 * s, 0.02 * s, 0, Math.PI * 2); ctx.fill();
        ctx.font = f('mono', 0.052 * s, 500);
        const txt = { idle: 'idle', working: 'working', waiting: 'waiting for approval', done: a.writes ? 'executed after approval' : 'done · read-only' }[st];
        ctx.fillText(txt, 0.145 * s, 0.335 * s);
      },
    });
    label.position.set(a.labelX || 0, a.labelY, 0);
    g.add(ped, head, ring, label);
    // floor path from coordinator
    const from = COORD.clone().add(V(0.45, 0, 0));
    const to = a.pos.clone().add(V(-0.3, 0, 0));
    const mid = from.clone().lerp(to, 0.5).add(V(0, 0, i === 0 ? -0.4 : i === 2 ? 0.4 : 0));
    const floorCurve = new THREE.QuadraticBezierCurve3(from.clone().setY(0.012), mid.clone().setY(0.012), to.clone().setY(0.012));
    const path = inkLine(floorCurve.getPoints(48), { opacity: 0.4, dashed: true, dash: 0.07, gap: 0.05 });
    scene.add(path);
    const airCurve = new THREE.QuadraticBezierCurve3(from.clone().add(V(0.35, 1.15, 0)), mid.clone().setY(1.0), to.clone().setY(0.95));
    return { g, a, head, headMat, ring, ringMat, label, state, airCurve, path };
  });

  // ---- packets (task cards out, result cards back) ----
  function packet(text, fill, ink) {
    const tw = 0.11 + text.length * 0.034;
    return paperCard({
      w: tw, h: 0.15, depth: 0.015, radius: 0.075, fill, castShadow: false, pxPerUnit: 600,
      draw: (ctx, W, H, s) => {
        ctx.fillStyle = ink;
        ctx.font = f('mono', 0.055 * s, 500);
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.fillText(text, W / 2, H / 2 + 1);
      },
    });
  }
  const tasks = agents.map((ag) => {
    const out = packet(ag.a.task, palette.surface, palette.ink);
    const back = packet(ag.a.result, palette.accent2, palette.surface);
    back.userData.body.material.toneMapped = false;
    scene.add(out, back);
    return { out, back };
  });

  // ---- approval gate + core banking ----
  // An approval frame: a doorway the change has to pass through. While it waits, an orange
  // barrier fills the frame ("waits for your OK"); on Confirm the barrier drops and the frame turns blue.
  const GATE_RY = 0.9;
  const gate = new THREE.Group();
  gate.position.copy(GATE);
  gate.rotation.y = GATE_RY;
  scene.add(gate);
  const GW = 0.78, GH = 0.98, GT = 0.06;
  const frameMat = new THREE.MeshStandardMaterial({ color: palette.ink, roughness: 0.55 });
  const beamMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.45, emissive: palette.accent, emissiveIntensity: 0.4 });
  beamMat.toneMapped = false;
  const postGeo = new THREE.BoxGeometry(GT, GH + GT, GT * 1.4);
  const postL = new THREE.Mesh(postGeo, frameMat); postL.position.set(-GW / 2 - GT / 2, (GH + GT) / 2, 0);
  const postR = new THREE.Mesh(postGeo, frameMat); postR.position.set(GW / 2 + GT / 2, (GH + GT) / 2, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(GW + GT * 2, GT * 1.3, GT * 1.5), beamMat);
  beam.position.set(0, GH + GT * 0.9, 0);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(GW + GT * 2 + 0.16, 0.03, 0.34), paperMaterial(palette.paperShade));
  sill.position.y = 0.015;
  for (const m of [postL, postR, beam, sill]) { m.castShadow = true; m.receiveShadow = true; gate.add(m); }
  // the barrier: an orange sheet with a lock, filling the frame
  const barrierPivot = new THREE.Group();
  barrierPivot.position.y = 0.03;
  gate.add(barrierPivot);
  const gateState = { ok: false };
  const barrier = canvasPlane(GW, GH - 0.03, (ctx, W, H, s) => {
    const ok = gateState.ok;
    ctx.fillStyle = ok ? 'rgba(43,58,103,0.16)' : 'rgba(255,74,28,0.22)';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = ok ? palette.accent2 : palette.accent;
    ctx.lineWidth = 0.012 * s;
    ctx.setLineDash([0.04 * s, 0.03 * s]);
    ctx.strokeRect(0.02 * s, 0.02 * s, W - 0.04 * s, H - 0.04 * s);
    ctx.setLineDash([]);
    // lock (or tick) in the middle
    const cx = W / 2, cy = H * 0.42;
    ctx.fillStyle = ok ? palette.accent2 : palette.accent;
    if (!ok) {
      ctx.lineWidth = 0.022 * s;
      ctx.beginPath(); ctx.arc(cx, cy - 0.05 * s, 0.07 * s, Math.PI, 0); ctx.stroke();
      roundRect(ctx, cx - 0.1 * s, cy - 0.05 * s, 0.2 * s, 0.16 * s, 0.025 * s); ctx.fill();
    } else {
      ctx.lineWidth = 0.03 * s; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 0.09 * s, cy); ctx.lineTo(cx - 0.02 * s, cy + 0.07 * s); ctx.lineTo(cx + 0.11 * s, cy - 0.08 * s); ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.font = f('mono', 0.05 * s, 500);
    ctx.fillText(ok ? 'APPROVED' : 'WAITS FOR', cx, H * 0.7);
    ctx.fillText(ok ? 'PASS' : 'YOUR OK', cx, H * 0.7 + 0.07 * s);
  }, { pxPerUnit: 500 });
  barrier.position.y = (GH - 0.03) / 2;
  barrier.material.side = THREE.DoubleSide;
  barrierPivot.add(barrier);
  const gateLab = textLabel('APPROVAL GATE', { kind: 'mono', weight: 500, height: 0.065, fill: palette.ink, letterSpacing: 0.04 });
  gateLab.position.set(0, GH + 0.22, 0);
  gate.add(gateLab);
  const gateN = new THREE.Vector3(Math.sin(GATE_RY), 0, Math.cos(GATE_RY)); // frame normal (the way through)
  const gateStop = GATE.clone().addScaledVector(gateN, -0.34).add(V(0, 0.5, 0));
  const gateOut = GATE.clone().addScaledVector(gateN, 0.45).add(V(0, 0.55, 0));

  const core = new THREE.Group();
  core.position.copy(CORE);
  core.rotation.y = -0.5;
  scene.add(core);
  const coreBox = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.55), paperMaterial(palette.paperShade));
  coreBox.position.y = 0.275;
  coreBox.castShadow = coreBox.receiveShadow = true;
  core.add(coreBox);
  const coreLab = paperCard({
    w: 0.76, h: 0.3, depth: 0.01, radius: 0.03, castShadow: false, pxPerUnit: 600,
    draw: (ctx, W, H, s) => {
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = palette.ink;
      ctx.font = f('display', 0.1 * s);
      ctx.fillText('Core banking', 0.06 * s, 0.13 * s);
      ctx.fillStyle = palette.muted;
      ctx.font = f('mono', 0.042 * s, 500);
      ctx.fillText('mock data only', 0.06 * s, 0.22 * s);
    },
  });
  coreLab.position.set(0, 0.3, 0.282);
  core.add(coreLab);
  const changesAg = agents[2];
  const toGate = new THREE.QuadraticBezierCurve3(changesAg.a.pos.clone().add(V(0.25, 0.95, 0.05)), gateStop.clone().lerp(changesAg.a.pos, 0.4).setY(0.75), gateStop);
  const throughGate = new THREE.QuadraticBezierCurve3(gateStop, gateOut, CORE.clone().add(V(-0.2, 0.75, 0.1)));
  scene.add(inkLine([changesAg.a.pos.clone().add(V(0.3, 0.012, 0.1)), GATE.clone().setY(0.012), CORE.clone().add(V(-0.35, 0.012, 0.1))], { opacity: 0.4, dashed: true, dash: 0.07, gap: 0.05 }));

  // ---- confirm panel (the human in the loop) ----
  const panel = new THREE.Group();
  panel.position.set(3.0, 1.75, 1.1);
  panel.rotation.y = -0.3;
  scene.add(panel);
  const pState = { phase: 'waiting' };
  const PW = 1.8, PH = 0.95;
  const pCard = paperCard({
    w: PW, h: PH, depth: 0.03, radius: 0.07, castShadow: false, pxPerUnit: 560,
    draw: (ctx, W, H, s) => {
      ctx.textBaseline = 'alphabetic';
      const ok = pState.phase === 'approved';
      ctx.fillStyle = ok ? palette.accent2 : palette.accent;
      ctx.font = f('mono', 0.048 * s, 500);
      ctx.fillText(ok ? 'APPROVED BY CUSTOMER · EXECUTED' : 'PROPOSED CHANGE · NOT RUN YET', 0.1 * s, 0.13 * s);
      ctx.fillStyle = palette.ink;
      ctx.font = f('display', 0.17 * s);
      ctx.fillText('Transfer $200', 0.1 * s, 0.33 * s);
      ctx.fillStyle = palette.muted;
      ctx.font = f('text', 0.06 * s, 500);
      ctx.fillText('from Checking to Savings', 0.1 * s, 0.43 * s);
      ctx.font = f('mono', 0.042 * s, 400);
      ctx.fillText(ok ? 'the agent ran it only after you said yes' : 'the agent prepared it; nothing runs until you confirm', 0.1 * s, 0.53 * s);
    },
  });
  panel.add(pCard);
  const btnGroup = new THREE.Group();
  btnGroup.position.set(-PW / 2 + 0.1 + 0.42, -PH / 2 + 0.2, 0.03);
  panel.add(btnGroup);
  const btnMat = paperMaterial(palette.accent, { roughness: 0.45, emissive: palette.accent, emissiveIntensity: 0.35 });
  btnMat.toneMapped = false;
  const btn = paperCard({ w: 0.84, h: 0.24, depth: 0.06, radius: 0.12, fill: palette.accent, castShadow: true });
  btn.userData.body.material = btnMat;
  btnGroup.add(btn);
  const bState = { text: 'Confirm' };
  const btnText = new THREE.Group();
  const btnFace = textLabel('Confirm', { kind: 'text', weight: 600, height: 0.12, fill: palette.surface });
  const btnFace2 = textLabel('Confirmed', { kind: 'text', weight: 600, height: 0.12, fill: palette.surface });
  btnText.add(btnFace, btnFace2);
  btnText.position.z = 0.032;
  btnGroup.add(btnText);
  const cancel = textLabel('Cancel', { kind: 'text', weight: 500, height: 0.1, fill: palette.muted });
  cancel.position.set(0.25, -PH / 2 + 0.2, 0.02);
  panel.add(cancel);

  // cursor (the customer's hand on the mouse)
  const arrow = (() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(0, -0.2); s.lineTo(0.05, -0.155); s.lineTo(0.085, -0.235); s.lineTo(0.115, -0.222); s.lineTo(0.082, -0.145); s.lineTo(0.145, -0.145); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.015, bevelEnabled: false });
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: palette.ink, roughness: 0.4 }));
    m.castShadow = true;
    return m;
  })();
  panel.add(arrow);
  const arrowStart = V(0.75, -0.75, 0.25), arrowEnd = V(btnGroup.position.x + 0.15, btnGroup.position.y + 0.02, 0.09);

  // ---------------- update ----------------
  let t = 0;
  const tmp = new THREE.Vector3();
  function setStatus(ag, st) {
    if (ag.state.status !== st) { ag.state.status = st; ag.label.userData.redraw(); }
  }
  function update(p, dt) {
    t += dt;
    const idle = dt === 0 ? 0 : 1;

    // request card: present, then shrinks a little once it has been split
    const split = ease(p, 0.08, 0.2);
    req.position.y = 2.45 + Math.sin(t * 0.8) * 0.01 * idle;
    setOpacity(req, lerp(1, 0.75, ease(p, 0.3, 0.4)));
    const routing = ease(p, 0.08, 0.14) * (1 - ease(p, 0.34, 0.4)) + ease(p, 0.84, 0.9) * (1 - ease(p, 0.95, 1));
    coordRing.material.color.copy(cMuted).lerp(cOr, routing);
    coordRing.material.opacity = 0.4 + 0.5 * routing;

    agents.forEach((ag, i) => {
      const a = ag.a;
      const tk = tasks[i];
      // task card: appears at coordinator, travels to agent
      const go = ease(p, 0.18 + i * 0.03, 0.32 + i * 0.03, easeOut);
      tk.out.visible = split > 0.02 && go < 0.995;
      if (tk.out.visible) {
        // before leaving, tasks stack above the coordinator; then they fly out
        tk.out.position.copy(ag.airCurve.getPoint(go)).add(tmp.set(0, (0.55 - i * 0.2) * (1 - go), 0));
        tk.out.position.y += Math.sin(t * 1.4 + i) * 0.008 * idle;
        tk.out.scale.setScalar(lerp(0.5, 1, split));
        setOpacity(tk.out, split);
        tk.out.quaternion.copy(camera.quaternion);
      }
      // status
      let st = 'idle';
      if (p >= a.work[0]) st = 'working';
      if (!a.writes && p >= a.work[1]) st = 'done';
      if (a.writes && p >= a.work[1]) st = 'waiting';
      if (a.writes && p >= 0.86) st = 'done';
      setStatus(ag, st);
      const active = st === 'working' || st === 'waiting';
      const target = active ? cOr : st === 'done' ? cBlue : cMuted;
      ag.ringMat.color.copy(target);
      ag.ring.rotation.z += dt * (active ? 1.6 : 0.2);
      ag.head.position.y = 0.85 + Math.sin(t * 1.3 + i) * 0.02 * idle + (active ? 0.03 : 0);
      ag.headMat.color.copy(active ? cOr : cBlue);
      ag.headMat.emissive.copy(cOr).multiplyScalar(active ? 0.25 + 0.1 * Math.sin(t * 4) * idle : 0);
      ag.label.quaternion.copy(camera.quaternion);

      // result card back to coordinator (read-only agents now; changes at the end)
      const rb = a.writes ? ease(p, 0.88, 0.96, easeOut) : ease(p, a.work[1], a.work[1] + 0.1, easeOut);
      tk.back.visible = rb > 0.001 && rb < 0.995;
      if (tk.back.visible) {
        tk.back.position.copy(ag.airCurve.getPoint(1 - rb)).add(V(0, 0.12, 0));
        tk.back.quaternion.copy(camera.quaternion);
      }
    });

    // the change: prepared -> stops at the gate -> approved -> executes
    const toG = ease(p, 0.46, 0.56, easeOut);
    const thru = ease(p, 0.82, 0.88);
    const ch2 = tasks[2];
    const changeCard = ch2.out;
    if (p >= 0.33 + 0.06 && p < 0.9) {
      changeCard.visible = true;
      setOpacity(changeCard, 1);
      changeCard.scale.setScalar(1);
      if (thru > 0) changeCard.position.copy(throughGate.getPoint(thru));
      else changeCard.position.copy(toGate.getPoint(toG));
      if (toG >= 1 && thru === 0) changeCard.position.y += Math.sin(t * 2.2) * 0.012 * idle;
      changeCard.quaternion.copy(camera.quaternion);
    } else if (p >= 0.9) changeCard.visible = false;
    // gate: barrier glows while the change waits, drops into the sill on approval
    const open = ease(p, 0.8, 0.86);
    const waiting = p > 0.5 && p < 0.8 ? 1 : 0;
    const okNow = p >= 0.8;
    if (gateState.ok !== okNow) { gateState.ok = okNow; barrier.userData.redraw(); }
    barrierPivot.scale.y = Math.max(0.001, 1 - open);
    barrier.material.opacity = 0.85 + 0.15 * Math.sin(t * 4) * waiting * idle;
    beamMat.color.copy(cOr).lerp(cBlue, open);
    beamMat.emissive.copy(cOr).lerp(cBlue, open).multiplyScalar(0.25 + 0.25 * waiting * (0.5 + 0.5 * Math.sin(t * 4) * idle));
    gateLab.quaternion.copy(camera.quaternion).premultiply(gate.quaternion.clone().invert());
    // core flashes when the transfer lands
    const land = bump(p, 0.86, 0.94);
    coreBox.material.emissive.copy(cBlue).multiplyScalar(land * 0.35);

    // panel appears when the change reaches the gate
    const show = ease(p, 0.5, 0.58);
    setOpacity(panel, show);
    panel.position.y = lerp(1.5, 1.68, show) + Math.sin(t * 0.8) * 0.008 * idle;
    const approved = p >= 0.82;
    const ph = approved ? 'approved' : 'waiting';
    if (pState.phase !== ph) { pState.phase = ph; pCard.userData.redraw(); }
    const waitPulse = !approved ? (0.5 + 0.5 * Math.sin(t * 4)) * idle : 0;
    btnMat.color.copy(approved ? cBlue : cOr);
    btnMat.emissive.copy(approved ? cBlue : cOr).multiplyScalar(approved ? 0.1 : 0.25 + 0.25 * waitPulse);
    btnFace.visible = !approved; btnFace2.visible = approved;
    const press = bump(p, 0.78, 0.84);
    btnGroup.position.z = 0.03 - press * 0.035;
    btnGroup.scale.setScalar(1 + 0.04 * waitPulse * show - press * 0.05);
    setOpacity(cancel, show * (approved ? 0 : 1));
    // cursor moves in and clicks
    const move = ease(p, 0.68, 0.79);
    arrow.visible = show > 0.5 && p < 0.9;
    arrow.position.copy(arrowStart).lerp(arrowEnd, move);
    arrow.position.z -= press * 0.02;
    setOpacity(arrow, show * (1 - ease(p, 0.85, 0.9)));

    // robot: request -> each agent as its task goes out -> the gate and the Confirm panel
    if (p < 0.1) robot.target.copy(req.position);
    else if (p < 0.34) robot.target.copy(agents[Math.min(2, Math.floor(range(p, 0.1, 0.34) * 3))].g.position).setY(0.9);
    else if (p < 0.46) robot.target.copy(req.position);
    else if (p < 0.86) robot.target.copy(panel.position);
    else robot.target.copy(CORE).setY(0.6);
    robot.update(p, dt);

    // camera: gentle sweep from the coordinator toward the approval
    const k = ease(p, 0, 1);
    const tgt = V(lerp(0.2, 0.6, k), 1.05, lerp(0.2, 0.4, k));
    camera.position.set(tgt.x + lerp(-0.5, 0.2, k) + Math.sin(t * 0.17) * 0.04 * idle, lerp(2.9, 2.7, k), tgt.z + lerp(9.0, 8.6, k));
    camera.lookAt(tgt);
  }

  function resize(w, h) { frameCamera(camera, w, h, { fov: FOV, zoom: 1.35, pan: 0.12, mPan: 0.08 }); }
  function dispose() { robot.dispose(); disposeObject(scene); }
  update(0, 0);
  return { scene, camera, update, resize, dispose, robot };
}
