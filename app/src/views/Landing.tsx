// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 The Codicil Authors
//
// The landing page: an ordinary scrolling website over a fixed field of points.
// As each section reaches the middle of the screen the field morphs: a sphere
// (what you leave), a cube (sealed), a ring (the clock), three clusters (the
// people you name) and a flat ledger split into what is public and what is not.

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Brand } from '../components/ui.js';
import '../landing.css';

// ─── Point field ────────────────────────────────────────────────────────────
const VS = `
attribute vec3 aA; attribute vec3 aB; attribute vec3 aC; attribute vec3 aD; attribute vec3 aE; attribute vec3 aR; attribute vec3 aK;
uniform float uT; uniform float uTime; uniform float uAspect; uniform float uPx; uniform float uAlpha; uniform float uIntro;
uniform vec2 uMouse; uniform vec3 uView; uniform vec3 uInk; uniform vec3 uSig; uniform vec3 uPriv; uniform vec3 uPub;
varying vec3 vCol; varying float vA;
mat2 rot(float a){ float c = cos(a); float s = sin(a); return mat2(c, -s, s, c); }
void main(){
  float t = uT + (aR.x - 0.5) * 0.35;
  float b = smoothstep(0.15, 0.95, t); float c = smoothstep(2.25, 2.95, t); float d = smoothstep(3.25, 3.95, t);
  float e = smoothstep(4.35, 4.95, t); float f = smoothstep(7.3, 7.95, t);
  vec3 p = aA; p = mix(p, aB, b); p = mix(p, aC, c); p = mix(p, aD, d); p = mix(p, aE, e); p = mix(p, aA, f);
  float turb = 4.0 * (b * (1.0 - b) + c * (1.0 - c) + d * (1.0 - d) + e * (1.0 - e) + f * (1.0 - f));
  p += normalize(aR - 0.5 + 0.0001) * (turb * 0.38 + (1.0 - uIntro) * 3.2);
  p += 0.022 * vec3(sin(uTime * 0.7 + aR.x * 40.0), sin(uTime * 0.6 + aR.y * 40.0), sin(uTime * 0.8 + aR.z * 40.0));
  float hb = fract(uTime * 0.9);
  float beat = exp(-hb * 14.0) + 0.6 * exp(-abs(hb - 0.22) * 14.0);
  float pulseOn = smoothstep(1.4, 1.8, uT) * (1.0 - smoothstep(2.3, 2.7, uT));
  p *= 1.0 + 0.045 * beat * pulseOn;
  float flt = e * (1.0 - f);
  p.xz = rot((uTime * 0.09 + uT * 0.8) * (1.0 - flt) + uMouse.x * 0.35) * p.xz;
  p.yz = rot(mix(0.2, -0.55, flt) + uMouse.y * 0.22) * p.yz;
  float persp = 3.4 / (5.2 - p.z);
  vec2 sp = p.xy * persp * uView.z; sp.x /= uAspect;
  gl_Position = vec4(sp + uView.xy, 0.0, 1.0);
  float big = step(0.972, aR.y) * (1.0 - flt);
  gl_PointSize = uPx * (0.55 + aR.z * 0.9 + aK.x * 0.45) * persp * (1.0 + 0.5 * beat * pulseOn) * mix(1.0, 5.0, big);
  vec3 col = uInk;
  col = mix(col, uSig, step(0.94, aR.y) * (1.0 - flt));
  col = mix(col, uPriv, aK.y * d * (1.0 - e));
  col = mix(col, aE.x < 0.0 ? uPub : uPriv, flt);
  vCol = col;
  vA = (0.3 + 0.7 * aR.z) * clamp(persp * 1.1 - 0.2, 0.15, 1.0) * uAlpha * uIntro * (0.85 + 0.35 * beat * pulseOn) * mix(1.0, 0.16, big);
}`;
const FS = 'precision mediump float; varying vec3 vCol; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d) * vA; if (a < 0.01) discard; gl_FragColor = vec4(vCol * a, a); }';

const UNIFORMS = ['uT', 'uTime', 'uAspect', 'uPx', 'uAlpha', 'uIntro', 'uMouse', 'uView', 'uInk', 'uSig', 'uPriv', 'uPub'] as const;

/** The five shapes every point travels through, plus per-point noise and flags. */
function shapes(N: number) {
  const R = Math.random;
  const mk = () => new Float32Array(N * 3);
  const A = mk(), B = mk(), C = mk(), D = mk(), E = mk(), RR = mk(), K = mk();
  const set = (arr: Float32Array, i: number, x: number, y: number, z: number) => { arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z; };
  const g = () => (R() + R() + R() - 1.5) / 1.5;
  const tri = [[0, 1.2], [-1.04, -0.6], [1.04, -0.6]];
  const rows = 13, cols = Math.ceil(N / rows);
  for (let i = 0; i < N; i++) {
    // A · sphere (fibonacci)
    const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), ph = i * 2.399963, rad = 1.3 + g() * 0.03;
    set(A, i, rad * r * Math.cos(ph), rad * y, rad * r * Math.sin(ph));
    // B · cube: faces and emphasised edges
    const hh = 0.95; let edge = 0;
    if (R() < 0.42) {
      edge = 1;
      const ax = Math.floor(R() * 3), s1 = R() < 0.5 ? -hh : hh, s2 = R() < 0.5 ? -hh : hh, u = (R() * 2 - 1) * hh;
      const v = ax === 0 ? [u, s1, s2] : ax === 1 ? [s1, u, s2] : [s1, s2, u];
      set(B, i, v[0], v[1], v[2]);
    } else {
      const f = Math.floor(R() * 6), a = (R() * 2 - 1) * hh, b = (R() * 2 - 1) * hh, s = f % 2 ? hh : -hh, ax = f >> 1;
      const v = ax === 0 ? [s, a, b] : ax === 1 ? [a, s, b] : [a, b, s];
      set(B, i, v[0], v[1], v[2]);
    }
    // C · ring (the clock), tilted
    const ta = R() * Math.PI * 2, tb = R() * Math.PI * 2, tr = 0.2 * Math.sqrt(R()), R0 = 1.5;
    const cx = (R0 + tr * Math.cos(tb)) * Math.cos(ta), cy = tr * Math.sin(tb), cz = (R0 + tr * Math.cos(tb)) * Math.sin(ta);
    set(C, i, cx, cy * Math.cos(1.15) - cz * Math.sin(1.15), cy * Math.sin(1.15) + cz * Math.cos(1.15));
    // D · three heirs, with branches to the root
    let cl = 0;
    const p = tri[i % 3];
    if (R() < 0.74) { cl = 1; set(D, i, p[0] + g() * 0.32, p[1] + g() * 0.32, g() * 0.32); }
    else { const s = R(); set(D, i, p[0] * s + g() * 0.02, p[1] * s + g() * 0.02, g() * 0.02); }
    // E · ledger plane (rows of points)
    const row = i % rows, col = Math.floor(i / rows);
    set(E, i, -2.3 + (col / cols) * 4.6, -1.2 + (row / (rows - 1)) * 2.4 + g() * 0.004, 0);
    set(RR, i, R(), R(), R());
    set(K, i, edge, cl, 0);
  }
  return { aA: A, aB: B, aC: C, aD: D, aE: E, aR: RR, aK: K };
}

interface Field {
  draw: (p: { t: number; time: number; intro: number; narrow: boolean; dpr: number; mouse: [number, number]; view: number[]; dim: number }) => void;
  dispose: () => void;
}

function createField(canvas: HTMLCanvasElement, narrow: boolean): Field | null {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return null;
  const N = narrow ? 14_000 : 26_000;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.warn('[codicil] shader', gl.getShaderInfoLog(s)); return null; }
    return s;
  };
  const v = sh(gl.VERTEX_SHADER, VS), f = sh(gl.FRAGMENT_SHADER, FS);
  if (!v || !f) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, v);
  gl.attachShader(prog, f);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('[codicil] link', gl.getProgramInfoLog(prog)); return null; }
  gl.useProgram(prog);
  const buffers: WebGLBuffer[] = [];
  Object.entries(shapes(N)).forEach(([name, data]) => {
    const buf = gl.createBuffer()!;
    buffers.push(buf);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, name);
    if (loc < 0) return;
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0);
  });
  const U = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(prog, n)])) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  gl.enable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);

  return {
    draw({ t, time, intro, narrow: nw, dpr, mouse, view, dim }) {
      const W = canvas.width, H = canvas.height;
      if (!W || !H || gl.isContextLost()) return;
      gl.viewport(0, 0, W, H);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.blendFunc(gl.ONE, gl.ONE);   // additive light on dark
      gl.useProgram(prog);
      gl.uniform1f(U.uT, t);
      gl.uniform1f(U.uTime, time);
      gl.uniform1f(U.uAspect, W / H);
      gl.uniform1f(U.uIntro, intro);
      gl.uniform1f(U.uPx, (nw ? 2.2 : 2.6) * dpr);
      gl.uniform1f(U.uAlpha, dim * 0.62 * (1 - 0.6 * ss(4.5, 5.0, t) * (1 - ss(7.2, 7.8, t))));
      gl.uniform2f(U.uMouse, mouse[0], mouse[1]);
      gl.uniform3f(U.uView, view[0], view[1], view[2]);
      gl.uniform3f(U.uInk, 0.95, 0.94, 0.92); gl.uniform3f(U.uSig, 0.9, 0.82, 0.66);
      gl.uniform3f(U.uPriv, 0.9, 0.82, 0.66); gl.uniform3f(U.uPub, 0.64, 0.74, 0.87);
      gl.drawArrays(gl.POINTS, 0, N);
    },
    dispose() {
      buffers.forEach((b) => gl.deleteBuffer(b));
      gl.deleteProgram(prog);
      gl.deleteShader(v);
      gl.deleteShader(f);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

// ─── Story maths ────────────────────────────────────────────────────────────
function ss(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
const clamp = (x: number) => Math.min(1, Math.max(0, x));


/** On a phone the field rests under the hero text at this height and size, in clip space. */
const REST_Y = -0.86, REST_SCALE = 0.27;

/**
 * Where the field rests on a phone: under the hero text, however tall that text is. The text's
 * height depends on the screen's width and the field's size on its height, so on a small phone a
 * fixed place put the field over the last line.
 */
function restBelow(text: Element | null): number {
  if (!text) return REST_Y;
  const bottom = 1 - (2 * (text.getBoundingClientRect().bottom + 28)) / window.innerHeight;
  return Math.min(REST_Y, bottom - REST_SCALE);
}

/** Camera keyframes: [t, x offset, y offset, scale]. The field sits to the right of the text, and spreads out behind the ledger. */
function view(t: number, narrow: boolean, rest = REST_Y): number[] {
  const K = narrow
    ? [[0, 0, rest, REST_SCALE], [0.8, 0, 0, 0.62], [4.2, 0, 0, 0.62], [5, 0, 0, 0.7], [7.2, 0, 0, 0.7], [8, 0, 0, 0.6]]
    : [[0, 0.42, 0.02, 0.72], [0.6, 0.44, 0, 0.64], [4.2, 0.44, 0, 0.64], [5, 0, -0.02, 0.98], [7.2, 0, -0.02, 0.98], [8, 0.54, 0, 0.52]];
  let i = 0;
  while (i < K.length - 2 && t > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], k = ss(a[0], b[0], t);
  return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
}

/**
 * Where the story is: each section carries the shape it shows (`data-t`),
 * and t is interpolated by which section is crossing the middle of the screen.
 */
function storyTime(anchors: HTMLElement[]): number {
  const mid = window.innerHeight / 2;
  const pts = anchors.map((el) => {
    const r = el.getBoundingClientRect();
    return [r.top + r.height / 2, Number(el.dataset.t)] as const;
  });
  if (!pts.length) return 0;
  if (mid <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [y0, t0] = pts[i], [y1, t1] = pts[i + 1];
    if (mid <= y1) return t0 + (t1 - t0) * clamp((mid - y0) / Math.max(1, y1 - y0));
  }
  return pts[pts.length - 1][1];
}

// ─── Content ────────────────────────────────────────────────────────────────
// The page leads with what Codicil is (a private, conditional release on
// Midnight), then what it is made of, then what it spares a Midnight user.
// Inheritance is one use of the primitive, not the definition of it.

const APP = '#/app';
const DEMO = '#/demo';
const REPO = 'https://github.com/Evangel90/Codicil';

type Status = 'live' | 'demo';
const STATUS: Record<Status, string> = { live: 'Live on Preview', demo: 'Guided demo' };

/** What the one primitive releases. */
const USES: { kind: string; title: string; body: string; status: Status[] }[] = [
  {
    kind: 'Value',
    title: 'Funds to the people you name',
    body: 'Tokens sit in the vault contract. After a release each heir claims their own share with a one-time nullifier. No heir learns what another receives, and nobody can claim twice.',
    status: ['live', 'demo'],
  },
  {
    kind: 'Secrets',
    title: 'A message or a file for one person',
    body: 'A letter, a PDF, the recovery phrase of a wallet kept elsewhere. It is encrypted on your device under a key cut in two: the recipient holds one half, your guardians hold the other in pieces.',
    status: ['live', 'demo'],
  },
  {
    kind: 'Disclosure',
    title: 'Documents for everyone',
    body: 'Seal what must come out if you are silenced. A fingerprint on the chain proves it existed today; a contract refuses every piece of its key until your vault has released.',
    status: ['demo'],
  },
  {
    kind: 'Signal',
    title: 'A canary anyone can watch',
    body: 'Every vault has a public status: checking in, gone silent, or released. Put a statement beside it and the silence says what you no longer can.',
    status: ['live', 'demo'],
  },
  {
    kind: 'Composability',
    title: 'A condition other contracts read',
    body: 'Any Midnight contract can ask a vault whether it has released and act on the answer: a savings position that pays out, a membership that passes on, an account that changes hands.',
    status: ['demo'],
  },
];

/** The cryptography, each piece with the job it does and where it runs. */
const PRIMITIVES: { tag: string; title: string; body: string; where: 'On chain' | 'On your device' | 'Both' }[] = [
  {
    tag: 'P-256 · WebAuthn',
    title: 'Passkey signatures checked inside a proof',
    body: 'A check-in is a Face ID signature that the contract verifies inside a zero-knowledge circuit. The chain learns that the owner approved, never which key did.',
    where: 'On chain',
  },
  {
    tag: 'Ed25519 · CIP-30',
    title: 'Wallet signatures, the same way',
    body: 'Prefer your wallet? Its Ed25519 signature is verified in a circuit too, against a salted commitment, so the ledger stores no key of yours.',
    where: 'On chain',
  },
  {
    tag: 'Commitments · Merkle trees',
    title: 'Who is named, kept off the ledger',
    body: 'Owner keys are salted commitments. Heirs and guardians are leaves of depth-10 Merkle trees, so the ledger holds two roots instead of names and shares.',
    where: 'On chain',
  },
  {
    tag: 'Nullifiers',
    title: 'Once each, and unlinkable',
    body: 'Every claim and every guardian vote spends a one-time nullifier. Nothing is paid twice, and the ledger does not show which guardian voted.',
    where: 'On chain',
  },
  {
    tag: 'Shamir · GF(256)',
    title: 'Threshold key splitting',
    body: 'The release half of a key is split t-of-n among guardians. Fewer than t pieces reveal nothing about it.',
    where: 'On your device',
  },
  {
    tag: 'AES-256-GCM · two-half keys',
    title: 'Neither side can open it alone',
    body: 'A sealed message needs the recipient’s half and enough guardian pieces. Guardians cannot read it; the recipient cannot open it early.',
    where: 'On your device',
  },
  {
    tag: 'X25519 · HKDF · WebAuthn PRF',
    title: 'One root, many ways in',
    body: 'Every key you use is derived from one root. The root opens with a synced passkey or a printed recovery code, so no single device, browser or company holds it.',
    where: 'On your device',
  },
  {
    tag: 'Padmé · SHA-256 · Arweave',
    title: 'Files stored where anyone can fetch them',
    body: 'Encrypted files are padded to hide their size and kept on permanent storage. The app checks every fetched byte against the hash it sealed.',
    where: 'Both',
  },
];

/** What is hard about Midnight today, and what Codicil does about it. */
const EASIER: [string, string, string][] = [
  ['Signing in', 'A seed phrase to write down and guard', 'Face ID or Touch ID, with a printed recovery code as a second way in'],
  ['Large contracts', 'A deployment too big for one block fails', 'Deployed in stages for you, and picked up where it stopped if interrupted'],
  ['Proofs', 'A local proof server you have to discover', 'The app checks for it and gives you the one command to start it'],
  ['Fees', 'DUST, and what each step costs, are unclear', 'Each action says what it costs before you approve it in your wallet'],
  ['Errors', 'Stack traces and error codes', 'What happened, whether anything changed, and what to do next'],
  ['The people you name', 'They would need to understand the protocol', 'A letter to keep. After a release their apps collect and open what is theirs'],
];

const STEPS: { title: string; body: string }[] = [
  { title: 'Seal', body: 'Choose what releases and to whom. Everything is encrypted on your device; the network receives commitments and fingerprints.' },
  { title: 'Check in', body: 'One touch of Face ID, as often as you choose. Each check-in is a proof that moves your deadline forward.' },
  { title: 'Wait', body: 'A missed deadline opens a challenge window, not a release. One check-in cancels it, and guardians can start it early if they know.' },
  { title: 'Release', body: 'The contract releases. Heirs claim, guardians’ apps hand over their pieces, and sealed things open for the people they were for.' },
];

const LEDGER: [string, string, string][] = [
  ['Heirs', 'root 0x7c3a…e91f', 'Ada 50%, Ben 30%, Cleo 20%'],
  ['Owner', 'commitment 0xa04d…22b8', 'Amara, Face ID on her phone'],
  ['Activity', 'counter 7', 'Checked in 12 February at 09:14'],
  ['Guardians', 'root 0x51e0…9a3c, 2 must agree', 'Dr. Mensah, Sarah Lin, Tomás'],
  ['Claims', '1 one-time stamp', 'Ben claimed on 2 April'],
  ['Balance', '25,000 tokens', 'Ada 12,500, Ben 7,500, Cleo 5,000'],
  ['Sealed file', 'fingerprint 0x3f80…c2a1, 2 of 3', 'deed.pdf, for Ada'],
  ['Disclosure', 'fingerprint 0x9be2…41d7, 2 of 3', 'What the documents say'],
];

/** What another contract writes to build on a vault. Copied from contracts/src. */
const BUILD: { title: string; body: string; code: string; file: string; link: string }[] = [
  {
    title: 'Act on a release',
    body: 'One assertion makes any contract wait for a vault. The vault answers yes or no and reveals nothing else.',
    code: 'contract CodicilVault {\n  circuit isReleasedForContract(): Boolean;\n}\n\nassert(vault.isReleasedForContract(), "vault not released");',
    file: 'inheritable_escrow.compact',
    link: 'The savings example, 52 lines',
  },
  {
    title: 'Reveal a key only after one',
    body: 'The seal register refuses every key piece until its vault has released, checks each piece against its commitment, then publishes it. Its keeper proves, without revealing a key, that it belongs to the vault’s owner.',
    code: 'assert(vault.isReleasedForContract(), "vault not released");\nassert(pieceChecks.member(check), "not a genuine piece");',
    file: 'codicil_seals.compact',
    link: 'The seal register',
  },
];

/** Said plainly, on the page, not only in the docs. */
const LIMITS: [string, string][] = [
  ['Guardians keep a promise', 'The register controls the public route, not the people. Enough guardians acting together could open a disclosure early; a private message would also need its recipient.'],
  ['Silence is all it sees', 'A vault cannot tell why you stopped checking in, and someone who can force you to keep checking in can keep it shut.'],
  ['Not everything is live yet', 'Wills, sealed messages and sealed files run in the live app. Public disclosures and contract hooks run in the guided demo.'],
  ['Test networks, not audited', 'Codicil runs on Midnight’s test networks, where tokens are free and worth nothing. Treat it as a rehearsal.'],
];

const FAQ: [string, React.ReactNode][] = [
  ['Is Codicil only for inheritance?', 'No. Inheritance is the most familiar use. The primitive is a private condition, “the owner has gone silent”, that releases funds, secrets, disclosures or a signal, and that other contracts can read.'],
  ['What if I am reported dead while I am alive?', 'Nothing is released. A report, like a missed deadline, only starts the challenge window. One check-in cancels it.'],
  ['What if I lose my phone?', 'Your passkey normally follows you through iCloud Keychain or Google Password Manager. If it does not, your printed recovery code opens your records on any device. A backup file holds the vault records themselves.'],
  ['Can Codicil take my money or read my messages?', <>No. Messages are encrypted on your device, and funds sit in a contract that pays only by its rules. While on a test network, the device that creates a vault keeps a maintenance key that could change the contract; removing it is planned. <a href={`${REPO}/blob/main/docs/THREAT_MODEL.md`}>The threat model</a>.</>],
  ['What is on the chain about a sealed message?', 'A message delivered by hand leaves nothing. One sent through the seal register records a fingerprint and how many pieces its key needs: that a sealed text exists and when, never what it says or who it is for.'],
  ['What does it cost?', 'Network fees only, paid in DUST, which your wallet generates from the NIGHT it holds. Codicil takes nothing.'],
  ['What happens if Codicil disappears?', <>Nothing changes. The vault is a contract on Midnight, and <a href={REPO}>the app is open source</a>. Anyone can run it.</>],
  ['Is this a legal will?', 'No. Use it next to a legal will, not in place of one. Nothing here is legal advice.'],
];

function Section({ id, n, eyebrow, title, lede, t, wide, children }: {
  id?: string; n: string; eyebrow: string; title: string; lede?: React.ReactNode; t?: number; wide?: boolean; children: React.ReactNode;
}) {
  return (
    <section id={id} className="lx-wrap lx-sec" data-t={t} aria-labelledby={`${id ?? n}-h`}>
      <header className={`lx-intro ${wide ? 'lx-intro-wide' : ''}`}>
        <p className="lx-eyebrow"><span className="lx-eyebrow-n">{n}</span>{eyebrow}</p>
        <h2 id={`${id ?? n}-h`} className="lx-h2">{title}</h2>
        {lede && <p className="lx-sec-lede">{lede}</p>}
      </header>
      {children}
    </section>
  );
}

// ─── Page ───────────────────────────────────────────────────────────────────
export function Landing() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [noGL, setNoGL] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [lens, setLens] = useState(56);

  useEffect(() => {
    const host = hostRef.current!;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const canvas = document.createElement('canvas');   // made here so a remount gets a fresh GL context
    canvas.className = 'lx-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    host.appendChild(canvas);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    const measure = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
    };
    measure();
    const field = createField(canvas, window.innerWidth < 820);
    if (!field) setNoGL(true);
    window.addEventListener('resize', measure);

    const anchors = Array.from(document.querySelectorAll<HTMLElement>('.lx [data-t]'));
    const heroText = document.querySelector('.lx-hero-text');
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e: globalThis.PointerEvent) => {
      mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove);
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    let raf = 0, cur = storyTime(anchors), i0: number | undefined;
    const tick = (now: number) => {
      const target = storyTime(anchors);
      cur = reduce ? target : cur + (target - cur) * 0.08;   // critically damped: no bounce
      mouse.x += (mouse.tx - mouse.x) * 0.05;
      mouse.y += (mouse.ty - mouse.y) * 0.05;
      if (field) {
        const time = now / 1000;
        i0 ??= time;
        const intro = reduce ? 1 : 1 - Math.pow(1 - Math.min(1, (time - i0) / 2.4), 4);
        const narrow = window.innerWidth < 820;
        // Past the hero the field steps back, so the content in front of it reads first.
        const away = ss(0.1, 0.9, cur) * (1 - ss(5.0, 5.5, cur)) + ss(7.2, 8, cur);
        field.draw({
          t: cur, time: reduce ? 3 : time, intro, narrow, dpr,
          mouse: [mouse.x, mouse.y], view: view(cur, narrow, narrow ? restBelow(heroText) : REST_Y),
          dim: narrow ? 1 - 0.7 * ss(0.15, 0.7, cur) : 1 - 0.55 * Math.min(1, away),
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', measure);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onScroll);
      field?.dispose();
      canvas.remove();
    };
  }, []);

  const jump = (id: string) => () => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  const lensFrom = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width) setLens(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
  };
  const lensKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 20 : 5;
    if (e.key === 'ArrowLeft') { e.preventDefault(); setLens((x) => Math.max(0, x - step)); }
    if (e.key === 'ArrowRight') { e.preventDefault(); setLens((x) => Math.min(100, x + step)); }
    if (e.key === 'Home') setLens(0);
    if (e.key === 'End') setLens(100);
  };

  return (
    <div className="lx">
      <div ref={hostRef} className="lx-field" aria-hidden="true" />
      {noGL && <div className="lx-nogl" aria-hidden="true" />}

      <header className={`lx-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="lx-wrap lx-header-row">
          <Brand />
          <nav aria-label="On this page" className="lx-nav">
            <button type="button" onClick={jump('protocol')}>Protocol</button>
            <button type="button" onClick={jump('cryptography')}>Cryptography</button>
            <button type="button" onClick={jump('midnight')}>For Midnight users</button>
            <button type="button" onClick={jump('build')}>Developers</button>
            <button type="button" onClick={jump('questions')}>FAQ</button>
          </nav>
          <span className="lx-header-end">
            <a href={DEMO} className="btn btn-ghost btn-sm lx-hide-sm">Demo</a>
            <a href={APP} className="btn btn-primary btn-sm">Launch app</a>
          </span>
        </div>
      </header>

      <main>
        <section className="lx-wrap lx-hero" data-t="0" aria-labelledby="lx-title">
          <div className="lx-hero-text">
            <p className="lx-badge fade-in"><span className="dot tone-armed" aria-hidden="true" />A privacy protocol on Midnight</p>
            <h1 id="lx-title" className="lx-h1 fade-in">Private, conditional release for value and secrets.</h1>
            <p className="lx-lede fade-in" style={{ animationDelay: '150ms' }}>
              Prove you are still here with one touch of Face ID. If you stop, zero-knowledge contracts release
              exactly what you set: funds to the people you name, a file to one person, documents to everyone, a
              signal other contracts act on. Until then the chain cannot tell what is sealed, who it is for, or
              that it is yours.
            </p>
            <div className="lx-actions fade-in" style={{ animationDelay: '300ms' }}>
              <a href={APP} className="btn btn-primary btn-lg">Launch the app <span className="arw" aria-hidden="true">→</span></a>
              <a href={DEMO} className="btn btn-secondary btn-lg">Watch the guided demo</a>
            </div>
            <p className="lx-note fade-in" style={{ animationDelay: '450ms' }}>
              Runs on Midnight’s test networks. No wallet? <a href="#/read">Read a real vault on Preview</a>.
            </p>
          </div>
        </section>

        <div className="lx-wrap lx-proof" aria-label="At a glance">
          <dl className="lx-proof-row">
            <div><dt>Check in with</dt><dd>Face ID, verified in a ZK circuit</dd></div>
            <div><dt>Secrets split</dt><dd>t-of-n among guardians</dd></div>
            <div><dt>Seed phrases</dt><dd>None to write down</dd></div>
            <div><dt>Tested</dt><dd>End to end on Preview</dd></div>
          </dl>
        </div>

        <Section
          id="protocol" n="01" eyebrow="The primitive" t={1} wide
          title="One private condition. Many things it can release."
          lede="Codicil turns “the owner has gone silent” into a fact the chain can enforce without learning anything else. Inheritance is the familiar use. It is not the only one."
        >
          <ul className="lx-cards">
            {USES.map((u) => (
              <li key={u.kind} className="lx-card">
                <span className="lx-card-kind">{u.kind}</span>
                <h3>{u.title}</h3>
                <p>{u.body}</p>
                <span className="lx-card-status">
                  {u.status.map((st) => <span key={st} className={`lx-status lx-status-${st}`}>{STATUS[st]}</span>)}
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <Section
          id="cryptography" n="02" eyebrow="Cryptography" t={1} wide
          title="Each primitive does one job."
          lede="What the chain must enforce is proved in zero knowledge. What must stay secret is encrypted before it leaves your device. Nothing relies on trusting us."
        >
          <ul className="lx-prims">
            {PRIMITIVES.map((p) => (
              <li key={p.tag} className="lx-prim">
                <span className="lx-prim-top">
                  <span className="lx-prim-tag">{p.tag}</span>
                  <span className={`lx-where lx-where-${p.where === 'On chain' ? 'chain' : p.where === 'Both' ? 'both' : 'device'}`}>{p.where}</span>
                </span>
                <h3>{p.title}</h3>
                <p>{p.body}</p>
              </li>
            ))}
          </ul>
          <p className="lx-note lx-after">
            Contracts written in Compact: a vault of 16 circuits and a seal register beside it.{' '}
            <a href={`${REPO}/blob/main/docs/DECISIONS.md`}>Every design decision, with its reasons</a>.
          </p>
        </Section>

        <Section
          id="midnight" n="03" eyebrow="For Midnight users" t={2} wide
          title="The hard parts of Midnight, handled."
          lede="Privacy should not cost usability. Codicil takes the steps that stop people today and does them for you, in words anyone can follow."
        >
          <div className="lx-compare" role="table" aria-label="Midnight today, and with Codicil">
            <div className="lx-compare-head" role="row">
              <span role="columnheader" />
              <span role="columnheader">Usually</span>
              <span role="columnheader">With Codicil</span>
            </div>
            {EASIER.map(([what, before, after]) => (
              <div key={what} className="lx-compare-row" role="row">
                <span role="rowheader" className="lx-compare-what">{what}</span>
                <span role="cell" className="lx-compare-before">{before}</span>
                <span role="cell" className="lx-compare-after">{after}</span>
              </div>
            ))}
          </div>
        </Section>

        <Section
          id="how" n="04" eyebrow="How it works" t={3.6}
          title="Set it up once. After that, one touch."
        >
          <ol className="lx-steps">
            {STEPS.map((s, i) => (
              <li key={s.title} className="lx-step">
                <span className="lx-step-n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <h3>{s.title}</h3>
                <p>{s.body}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section
          id="privacy" n="05" eyebrow="What stays private" t={5.6} wide
          title="What a stranger can see."
          lede="A blockchain is public, so what matters is what gets written to it. Drag across the table: on the left, what the network records; on the right, what exists only on the owner’s device."
        >
          <div
            className="glass lx-table"
            onPointerMove={lensFrom}
            onPointerDown={lensFrom}
          >
            <div className="lx-tcol">
              <div className="lx-thead"><span className="lx-k">Field</span><span className="lx-pub">What anyone can read</span></div>
              {LEDGER.map(([k, pub]) => (
                <div key={k} className="lx-trow"><span className="lx-k">{k}</span><span className="mono lx-pub">{pub}</span></div>
              ))}
            </div>
            <div className="lx-tcol lx-private" aria-hidden={lens > 98} style={{ clipPath: `inset(0 0 0 ${lens.toFixed(2)}%)` }}>
              <div className="lx-thead"><span className="lx-k">Field</span><span className="lx-priv lx-right">Only on the owner’s device</span></div>
              {LEDGER.map(([k, , priv]) => (
                <div key={k} className="lx-trow"><span className="lx-k">{k}</span><span className="lx-priv lx-right">{priv}</span></div>
              ))}
            </div>
            <div className="lx-handle-line" style={{ left: `${lens.toFixed(2)}%` }}>
              <div
                className="lx-handle"
                role="slider"
                tabIndex={0}
                aria-label="Compare what the chain sees with what stays on the device"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(lens)}
                aria-valuetext={`${Math.round(100 - lens)}% of the table shows the private side`}
                onKeyDown={lensKey}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 7-5 5 5 5M15 7l5 5-5 5" /></svg>
              </div>
            </div>
          </div>
          <p className="lx-note lx-after">
            Not hidden: how much a vault holds, the size of each share when it is claimed, and that a sealed text
            exists. <a href={`${REPO}/blob/main/docs/PRIVACY.md`}>Every field, explained</a>.
          </p>
        </Section>

        <Section
          id="build" n="06" eyebrow="Developers" t={8} wide
          title="Build on a release."
          lede="A vault’s release is public state other Midnight contracts can depend on. Two ways in, each a few lines of Compact."
        >
          <div className="lx-build-list">
            {BUILD.map((b) => (
              <article key={b.file} className="lx-card">
                <h3>{b.title}</h3>
                <p>{b.body}</p>
                <pre className="lx-code" tabIndex={0} aria-label={`From ${b.file}`}><code>{b.code}</code></pre>
                <a className="lx-more" href={`${REPO}/blob/main/contracts/src/${b.file}`}>{b.link} <span aria-hidden="true">→</span></a>
              </article>
            ))}
          </div>
        </Section>

        <Section id="limits" n="07" eyebrow="Limits" t={8} title="What it does not do." wide>
          <dl className="lx-limits">
            {LIMITS.map(([limit, detail]) => (
              <div key={limit}>
                <dt>{limit}</dt>
                <dd>{detail}</dd>
              </div>
            ))}
          </dl>
        </Section>

        <Section id="questions" n="08" eyebrow="FAQ" t={8} title="Questions.">
          <div className="lx-faq-list">
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </Section>

        <section className="lx-wrap lx-cta" aria-labelledby="cta-h">
          <div className="lx-cta-box">
            <h2 id="cta-h" className="lx-h2">See a release from start to finish.</h2>
            <p>The guided demo plays funds, a sealed letter and a public disclosure through to release in a few minutes, in your browser. The live app does it on Midnight’s Preview network.</p>
            <div className="lx-actions">
              <a href={APP} className="btn btn-primary btn-lg">Launch the app <span className="arw" aria-hidden="true">→</span></a>
              <a href={DEMO} className="btn btn-secondary btn-lg">Watch the guided demo</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="lx-footer">
        <div className="lx-wrap lx-footer-row">
          <Brand />
          <nav aria-label="Project" className="lx-footer-links">
            <a href={REPO}>Source code</a>
            <a href={`${REPO}#readme`}>Documentation</a>
            <a href={`${REPO}/blob/main/docs/PRIVACY.md`}>Privacy details</a>
            <a href={`${REPO}/blob/main/docs/THREAT_MODEL.md`}>Threat model</a>
            <a href="https://midnight.network">Built on Midnight</a>
          </nav>
          <p className="lx-fine">Open source. Test network, not audited. Not legal advice.</p>
        </div>
      </footer>
    </div>
  );
}
