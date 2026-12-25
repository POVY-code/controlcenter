// The controller of the test section, drawn live: a 3D model (img/pad/pad.bin, made by docs/pad.py) shown as a shell of lines, and the page's background that it shakes.
// Each picture: 1. where every point is and which way it faces, 2. the edges in that, 3. lines and light in the theme's colours. The ripples are a second canvas behind the page
export const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;
const MODEL = HEAD + `
layout(location=0) in vec4 p; layout(location=1) in vec4 n; uniform mat4 view; uniform vec4 eye;   // eye: shift x, y, nearness, shape
out vec3 at; out vec3 way; out float deep; flat out float sub;
void main() { at = p.xyz / 8000.; sub = p.w; vec4 v = view * vec4(at, 1); way = mat3(view) * n.xyz; deep = v.z; float d = 18.6 - v.z;
  gl_Position = vec4((vec2(4.1667, 4.1667 * eye.w) * v.xy - eye.xy * d) * eye.z, (d - 14.) / 10. * d, d); }`;
const SURFACE = HEAD + `
in vec3 at; in vec3 way; in float deep; flat in float sub; layout(location=0) out vec4 place; layout(location=1) out vec4 look;
uniform int id; uniform float lit, thick, cover; uniform vec2 buzz; uniform vec4 spot;
float trace(float f, float wide, float a) { return clamp(wide * thick + .5 - abs(f) / max(fwidth(f), 1e-6), 0., 1.) * a; }
float again(float v, float gap) { return (abs(fract(v / gap) - .5) - .5) * gap; }
float ramp(float v, float a, float b) { float t = clamp((v - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float middle(vec2 q) { return -.62 * ramp(-q.y, .5, 2.6) - .1 * ramp(abs(q.x), 1.6, 3.4); }
void main() {
  vec3 n = normalize(way); float ink = 0., on = lit; vec2 q = at.xy; float x = abs(q.x);
  if (id == 0 && sub < .5) {   // the body: seam, ribs of the grips, dishes, collars, speaker
    float edge = 2.98 - .16 * ramp(-q.y, 1., 2.4) - .1 * ramp(q.y, .2, 1.2), side = max(x - edge, middle(q) - .06 - at.z), top = middle(q) + .46 + .16 * ramp(x, 1.6, 3.) - .3;
    ink = trace(side, 1.1, .85);
    float rib = trace(again(q.y + .55 * at.z - .25 * x, .15), .7, .5); if (side > .05 && q.y < .9) ink = max(ink, rib);
    if (side < 0.) {
      ink = max(ink, trace(length(vec2(x - 2.18, q.y - .7)) - .7, .7, .5));
      float collar = trace(length(vec2(x - 1.08, q.y + .42)) - .665, .7, .55); if (at.z > top) ink = max(ink, collar);
      for (int r = 0; r < 2; r++) { float d = length(vec2(again(q.x + float(r) * .045, .09), q.y - (r == 0 ? .1 : .015))) - .021; if (x < .42 && at.z > 0.) ink = max(ink, clamp(.5 - d / max(fwidth(d), 1e-6), 0., 1.) * .85 * step(abs(d), .06)); }
    }
    on = (q.x < 0. ? buzz.x : buzz.y) * ramp(x, 1.9, 3.1) * ramp(-q.y, -.6, .8);
  } else if (id == 1) {   // the glass: a line along its edge, and four screws
    float gx = 1.42 - (q.y > .86 ? (1.44 - q.y) * .345 : .2 + (.86 - q.y) * .731), rim = min(min(1.44 - q.y, q.y - .34), (gx - x) * .85); ink = trace(rim - .075, .7, .5);
    vec2 s = vec2(x - (q.y > .9 ? 1.24 : .74), q.y - (q.y > .9 ? 1.3 : .47)); float h = length(s); ink = max(ink, trace(h - .045, .9, .9)); float slot = trace(s.x + s.y * .6, .7, .9); if (h < .03) ink = max(ink, slot);
  } else if (spot.w == 1.) { float r = trace(length(q - spot.xy) - .3, .9, .8); if (at.z > spot.z) ink = r; }   // top of a stick
  else if (spot.w == 2.) { float r = trace(again(at.z, .105), .7, .5); if (at.z < -.42 && at.z > -1.32) ink = r; }   // trigger
  else if (spot.w == 3.) { vec2 c = q - vec2(-2.18, .7); float u = dot(c, spot.xy), v = c.x * spot.y - c.y * spot.x, f = max(.3 - u, (u - .3) * .8 + abs(v) - .075); float r = trace(f, .9, .85); if (n.z > -2. && at.z > spot.z) ink = r; }
  place = vec4(n.xy, deep, float(id * 2 + 2) + sub); look = vec4(ink, on, 0, cover);
}`;
export const FLAT = HEAD + `void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;
const EDGES = HEAD + `
uniform sampler2D place, look; uniform vec2 unit; uniform int far; out vec4 o;
vec3 face(vec4 a) { return vec3(a.xy, sqrt(max(0., 1. - dot(a.xy, a.xy)))); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), top = textureSize(place, 0) - 1; vec4 a = texelFetch(place, c, 0); vec3 n = face(a); bool in_ = a.w > .5 && a.w < 79.; float rim = 0., part = 0., fold = 0., bend = 0.;
  for (int i = 0; i < 2; i++) {
    ivec2 d = i == 0 ? ivec2(1, 0) : ivec2(0, 1); vec4 b = texelFetch(place, min(c + d, top), 0); bool with_ = b.w > .5 && b.w < 79.;
    if (in_ != with_) rim = 1.; else if (in_ && a.w != b.w) part = 1.;
    else if (in_) {
      vec3 m = face(b); float gap = abs(dot(vec3(vec2(d) * unit, b.z - a.z), n)); if (abs(b.z - a.z) > .09 && gap > .045 || dot(n, m) < .8) fold = 1.;
      vec4 e = texelFetch(place, min(c + d * far, top), 0); if (e.w == a.w) bend = max(bend, 1. - dot(n, face(e)));
    }
  }
  o = vec4(rim, part, fold, in_ ? max(texelFetch(look, c, 0).r, .035 + .34 * pow(1. - n.z, 2.4) + .55 * min(bend, .45)) : 0.);
}`;
const BLUR = HEAD + `
uniform sampler2D from; uniform vec2 go; uniform int first; out vec4 o;
void main() { vec2 s = 1. / vec2(textureSize(from, 0)), uv = gl_FragCoord.xy * (first == 1 ? 4. : 1.) * s; float v = 0., all = 0.;
  for (int i = -6; i <= 6; i++) { float w = exp(-float(i * i) / 14.); vec4 t = texture(from, uv + go * float(i) * s * (first == 1 ? 4. : 1.)); v += w * (first == 1 ? t.g : t.r); all += w; } o = vec4(v / all); }`;
const FINISH = HEAD + `
uniform sampler2D edges, look, glow; uniform vec2 size; uniform vec3 text, accent, back, wide; out vec4 o;
void main() {
  vec2 uv = gl_FragCoord.xy / size, whole = vec2(textureSize(edges, 0)), q = uv * whole; ivec2 c = ivec2(q); vec3 line = vec3(0), soft = max(wide * .72, .7); int r = int(ceil(soft.x * 2.2)); float fine = 0., all = 0.;
  // The edges are whole points, so every line is the soft sum of the points near it: that takes the steps out of slanting lines
  for (int y = -r; y <= r; y++) for (int x = -r; x <= r; x++) { ivec2 t = c + ivec2(x, y); vec4 e = texelFetch(edges, clamp(t, ivec2(0), ivec2(whole) - 1), 0); vec2 d = vec2(t) + 1. - q, m = d - .5; float far = dot(d, d), w = exp(-dot(m, m) / 1.6);
    line += e.rgb * exp(-far / (2. * soft * soft)); fine += e.a * w; all += w; }
  line = min(line / (soft * 2.507) * 1.15, 1.);
  vec4 k = texture(look, uv); float ink = max(max(line.x, max(line.y * .95, line.z * .85)), fine / all), g = texture(glow, uv).r;
  vec3 color = mix(mix(text, accent, clamp(dot(uv - vec2(.2, 1.), vec2(.6, -1.)) / 1.36, 0., 1.)), accent, clamp(k.g * 1.3, 0., 1.)); float lit = k.g * .5;
  float a = max(ink, lit); vec4 top = vec4(mix(accent, color, a > 0. ? ink / a : 0.) * a, a), under = vec4(back * k.a, k.a);
  float halo = g * .6; under = vec4(accent * halo, halo) + under * (1. - halo); o = top + under * (1. - a);
}`;
const WAVES = HEAD + `
uniform sampler2D state, touch; uniform vec2 go; uniform vec3 grips; out vec4 o;   // grips: left, right, and 1 when the whole controller moves

void main() {
  ivec2 c = ivec2(gl_FragCoord.xy), top = textureSize(state, 0) - 1; vec2 s = texelFetch(state, c, 0).rg; vec4 t = texelFetch(touch, c, 0);
  float round_ = texelFetch(state, max(c - ivec2(1, 0), 0), 0).r + texelFetch(state, min(c + ivec2(1, 0), top), 0).r + texelFetch(state, max(c - ivec2(0, 1), 0), 0).r + texelFetch(state, min(c + ivec2(0, 1), top), 0).r - 4. * s.r;
  float push = mix((grips.x - s.r) * t.x + (grips.y - s.r) * t.y, (grips.x - s.r) * t.a, grips.z), v = (s.g + (round_ * go.y - s.r + push * 9000.) * go.x) / (1. + (t.z + 70. * t.a * grips.z) * go.x); o = vec4(s.r + v * go.x, v, 0, 0);
}`;
const LOOK = HEAD + `
uniform sampler2D state, touch; uniform float whole; out vec4 o;
void main() { ivec2 c = ivec2(gl_FragCoord.xy); o = vec4(texelFetch(state, c, 0).rg, 0, 1. - whole * texelFetch(touch, c, 0).a); }`;
const SURF = HEAD + `
uniform sampler2D hills; uniform vec4 pad, eye; uniform mat4 view; uniform float strength, half_, dark, speed; uniform vec3 text, accent; out vec4 o;
void main() {   // what the eye sees through this point of the page, on the ground the controller lies on
  vec2 clip = (gl_FragCoord.xy - pad.xy) / pad.zw * 2. - 1.; vec2 r = (clip / eye.z + eye.xy) / vec2(4.1667, 4.1667 * eye.w);
  mat3 back = transpose(mat3(view)); vec3 from = back * (vec3(0, 0, 18.6) - view[3].xyz), way = back * vec3(r, -1); float d = (-.9 - from.z) / way.z; if (d < 0.) { o = vec4(0); return; }
  vec2 q = from.xy + way.xy * d; vec4 h = texture(hills, q / (2. * half_) + .5); float far = length(q), keep = h.a * strength * (1. - smoothstep(8., 16.5, far));
  // Height and speed together tell how strong the wave is here and where in the wave this point is, so every crest is an equally thin line
  float quick = h.g / speed, strong = sqrt(h.r * h.r + quick * quick), wave = h.r / max(strong, 1e-5); keep *= strong / (strong + .022);
  float line = smoothstep(.78, .98, wave), band = smoothstep(-.1, 1., wave);
  // Only the thin line is bright: wide bands that flash this fast would be hard on the eyes
  float a = (band * mix(.2, .3, dark) + line * .62) * keep; vec3 color = mix(accent, dark > .5 ? text : accent, line * .45);
  o = vec4(color * a, a);
}`;

/** A short rest, so that long work does not hold up the page */
const rest = () => new Promise(r => setTimeout(r, 8));
const begun = new WeakMap();   // programs that the graphics card is getting ready, by drawing
function begin(gl, a, b) {
  const shader = (kind, text) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); return s; };
  const p = gl.createProgram(); gl.attachShader(p, shader(gl.VERTEX_SHADER, a)); gl.attachShader(p, shader(gl.FRAGMENT_SHADER, b)); gl.linkProgram(p); return p;
}
/** Gets programs ready beside the page. Asking for one too early would stop everything until it is done */
export async function warm(gl, ...pairs) {
  const ext = gl.getExtension('KHR_parallel_shader_compile'), list = new Map(); begun.set(gl, list);
  for (const [a, b] of pairs) { list.set(a + b, begin(gl, a, b)); await rest(); }
  for (let i = 0; i < 300 && !gl.isContextLost() && (ext ? [...list.values()].some(p => !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) : i < 30); i++) await rest();
  for (const p of list.values()) { gl.getProgramParameter(p, gl.LINK_STATUS); await rest(); }   // some browsers only finish one when asked, so one at a time
}
export function program(gl, a, b) {
  const list = begun.get(gl), p = list?.get(a + b) || begin(gl, a, b); list?.delete(a + b);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join(''));
  const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u };
}
export function picture(gl, kind, w, h, how) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, kind, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, how], [gl.TEXTURE_MAG_FILTER, how], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return t; }
export function board(gl, ...pics) { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); pics.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(pics.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; }

// 4 x 4 turns and moves, column after column
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const move = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const spin = (axis, deg) => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); return new Float32Array(axis === 'x' ? [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1] : axis === 'y' ? [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1] : [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
const chain = (...m) => m.reduce(mul), about = (x, y, z, m) => chain(move(x, y, z), m, move(-x, -y, -z));
const mix = (v, list) => { for (let i = 1; i < list.length; i++) if (v <= list[i][0] || i === list.length - 1) { const [a, x] = list[i - 1], [b, y] = list[i]; return x + (y - x) * Math.min(1, Math.max(0, (v - a) / (b - a))); } };

/** The page's own background as a surface that the grips push. A canvas behind the whole page shows it, from the same viewpoint as the controller. */
async function makeFloor(shell, seen) {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return null;
  await warm(gl, [FLAT, WAVES], [FLAT, LOOK], [FLAT, SURF]);
  canvas.className = 'pad-floor'; canvas.setAttribute('aria-hidden', 'true'); canvas.style.display = 'none'; document.body.append(canvas);
  const N = innerWidth < 700 ? 320 : 448, HALF = 17, gap = HALF * 2 / N, EACH = 1 / 300;
  const ramp = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const touch = new Float32Array(N * N * 4);   // where the left and the right grip press, how fast waves die there, and the oval that moves when the whole controller does
  for (let j = 0, i = 0; j < N; j++) for (let k = 0; k < N; k++, i += 4) {
    const x = (k + .5) * gap - HALF, y = (j + .5) * gap - HALF; let best = 1e9, inside = false;
    if (Math.abs(x) < 5 && Math.abs(y) < 5) for (let a = 0, b = shell.length - 2; a < shell.length; b = a, a += 2) {
      const ax = shell[a], ay = shell[a + 1], ex = shell[b] - ax, ey = shell[b + 1] - ay, wx = x - ax, wy = y - ay, t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey + 1e-9)));
      best = Math.min(best, (wx - ex * t) ** 2 + (wy - ey * t) ** 2); if ((ay > y) !== (ay + ey > y) && x < ex * (y - ay) / ey + ax) inside = !inside;
    }
    const press = inside ? ramp(Math.abs(x), 1.6, 2.4) * ramp(-y, -.9, .2) : 0; touch[i + (x < 0 ? 0 : 1)] = press;
    touch[i + 2] = .8 + 30 * ramp(Math.max(Math.abs(x), Math.abs(y)) / HALF, .82, 1) + 70 * press; touch[i + 3] = 1 - ramp(Math.hypot(x / 3.35, (y + .45) / 2.45), .82, 1.02);
  }
  let made, clock = null, rest = 0, last = null, blank = true, broad = 0, high = 0;
  function build() {
    const m = { move: program(gl, FLAT, WAVES), look: program(gl, FLAT, LOOK), show: program(gl, FLAT, SURF), empty: gl.createVertexArray(), side: 0 };
    m.touch = picture(gl, gl.RGBA32F, N, N, gl.NEAREST); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, N, gl.RGBA, gl.FLOAT, touch);
    m.state = [0, 1].map(() => picture(gl, gl.RG32F, N, N, gl.NEAREST)); m.hills = picture(gl, gl.RGBA16F, N, N, gl.LINEAR);
    m.boards = m.state.map(t => board(gl, t)); m.lean = board(gl, m.hills); gl.bindVertexArray(m.empty); made = m; clear();
  }
  const bind = (u, at, t) => { gl.activeTexture(gl.TEXTURE0 + at); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, at); }, wall = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const clear = () => { for (const b of made.boards) { gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); } };
  const wipe = () => { if (blank) return; blank = true; canvas.style.display = 'none'; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };
  function run(from, to, grips) {   // grips(t) says how high both grips are at that moment
    const { p, u } = made.move; gl.useProgram(p); gl.viewport(0, 0, N, N); bind(u.touch, 1, made.touch); gl.uniform2f(u.go, EACH, 169 / (gap * gap));
    for (let t = from; t < to - 1e-6; t += EACH) { gl.bindFramebuffer(gl.FRAMEBUFFER, made.boards[1 - made.side]); bind(u.state, 0, made.state[made.side]); gl.uniform3fv(u.grips, grips(t)); wall(); made.side ^= 1; }
  }
  function show() {
    if (!last || gl.isContextLost()) return; const at = seen.getBoundingClientRect(), wide = document.documentElement.clientWidth; if (wide !== broad) { broad = wide; high = 0; }
    if (innerHeight > high) { high = innerHeight; canvas.style.height = high + 'px'; }   // the address bar of a phone comes and goes; the canvas keeps the larger size
    if (last.strength < .001 || at.bottom < -high * .6 || at.top > high * 1.6) { wipe(); return; }
    const k = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(wide * k), h = Math.round(high * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (blank) { blank = false; canvas.style.display = ''; } gl.viewport(0, 0, N, N); gl.bindFramebuffer(gl.FRAMEBUFFER, made.lean); gl.useProgram(made.look.p); bind(made.look.u.state, 0, made.state[made.side]); bind(made.look.u.touch, 1, made.touch); gl.uniform1f(made.look.u.whole, last.whole); wall();
    const { p, u } = made.show; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(p); bind(u.hills, 0, made.hills);
    gl.uniform4f(u.pad, at.left * k, h - at.bottom * k, at.width * k, at.height * k); gl.uniform4fv(u.eye, last.eye); gl.uniformMatrix4fv(u.view, false, last.view); gl.uniform1f(u.strength, last.strength); gl.uniform1f(u.speed, last.speed * 2 * Math.PI); gl.uniform1f(u.half_, HALF);
    gl.uniform3fv(u.text, last.colors.text); gl.uniform3fv(u.accent, last.colors.accent); gl.uniform1f(u.dark, last.colors.under.reduce((a, b) => a + b) < 1.5 ? 1 : 0); wall();
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); made = null; }); canvas.addEventListener('webglcontextrestored', () => { build(); show(); });
  addEventListener('scroll', show, { passive: true }); addEventListener('resize', show); build();
  return {
    draw(s, view, eye, colors, grips, speed) {
      if (!made || gl.isContextLost()) return;
      if (s.sand < .001) { if (!blank) { wipe(); clear(); } last = null; clock = null; return; }
      if (s.before) { clear(); run(0, s.before, grips); clock = s.time; }
      if (clock === null) clock = s.time; rest = Math.min(s.time - clock, .06); const steps = Math.floor(rest / EACH); if (steps > 0) run(s.time - rest, s.time - rest + steps * EACH, grips); clock = s.time - rest + steps * EACH;
      last = { view, eye, colors, strength: s.sand, whole: grips(s.time)[2], speed }; show();
    },
  };
}

// The model comes packed (docs of the packing: every point is told by its distance to the corners before it). This lays it out as the graphics card wants it
async function unpack(answer) {
  const all = new Uint8Array(await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const long = new DataView(all.buffer).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(all.subarray(4, 4 + long))), even = n => n + 3 & ~3;
  let from = 4 + long, size = 0; for (const p of Object.values(head.parts)) { p[0] = size; size += p[1] * 12 + even(p[2] * 2); }
  const file = new ArrayBuffer(size), back = v => v >> 1 ^ -(v & 1);
  const pairs = n => { const a = new Uint16Array(n); for (let i = 0; i < n; i++) a[i] = all[from + i] | all[from + n + i] << 8; from += n * 2; return a; };
  for (const [at, many, corners] of Object.values(head.parts)) {
    await rest();
    const by = [0, 1, 2, 3].map(() => pairs(many)); for (let k = 0; k < 3; k++) { by.push(all.subarray(from, from + many)); from += many; }
    const told = pairs(corners), place = new Int16Array(file, at, many * 4), way = new Int8Array(file, at + many * 8, many * 4), tris = new Uint16Array(file, at + many * 12, corners);
    for (let i = 0, seen = 0; i < corners; i++) {
      if (told[i]) { tris[i] = seen - told[i]; continue; }
      const j = i % 3, a = j ? tris[i - j] : seen - 1, b = j === 2 ? tris[i - 1] : a;
      for (let k = 0; k < 7; k++) {
        const to = k < 4 ? place : way, n = k < 4 ? k : k - 4;
        to[seen * 4 + n] = (a < 0 ? 0 : to[a * 4 + n] + to[b * 4 + n] >> 1) + back(by[k][seen]);
      }
      tris[i] = seen++;
    }
  }
  return [head, file];
}

export default async function controller(canvas, answer) {   // answer: the fetched model
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false });
  if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('no 3D here');
  await warm(gl, [MODEL, SURFACE], [FLAT, EDGES], [FLAT, BLUR], [FLAT, FINISH]);
  const [head, file] = await unpack(await answer), base = 0;
  const names = Object.keys(head.parts);
  const [bodyAt, bodyMany] = head.parts.body, points = new Int16Array(file, base + bodyAt, bodyMany * 4), outline = [];
  for (let i = 0; i < bodyMany; i += 160) outline.push([points[i * 4] / 8000, points[i * 4 + 1] / 8000, points[i * 4 + 2] / 8000]);
  for (const n of ['L2', 'R2']) { const [a, many] = head.parts[n], q = new Int16Array(file, base + a, many * 4); for (let i = 0; i < many; i += 40) outline.push([q[i * 4] / 8000, q[i * 4 + 1] / 8000, q[i * 4 + 2] / 8000]); }

  let made, budget = innerWidth < 700 ? 1.2e6 : 2.8e6, slow = 0, seenFor = 0, fast = 12, width = canvas.clientWidth, colors = { text: [1, 1, 1], accent: [.3, .4, 1], under: [0, 0, 0] }, last;
  function build() {
    const m = { surface: program(gl, MODEL, SURFACE), edges: program(gl, FLAT, EDGES), blur: program(gl, FLAT, BLUR), finish: program(gl, FLAT, FINISH), parts: {}, empty: gl.createVertexArray(), size: '' };
    const data = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, data); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(file, base), gl.STATIC_DRAW);
    for (const n of names) {
      const [at, many, corners] = head.parts[n], a = gl.createVertexArray(), i = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, data);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 8, at); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 4, at + many * 8);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(file, base + at + many * 12, corners), gl.STATIC_DRAW); m.parts[n] = [a, corners];
    }
    gl.bindVertexArray(null); made = m;
  }
  function fit() {   // as many points as the screen has, and up to three times as fine underneath
    const m = made, wide = width || 600, k = Math.min(devicePixelRatio || 1, 2), w = Math.round(wide * k), h = Math.round(w * .74); if (m.size === `${w} ${budget}`) return;
    for (const t of m.pics || []) gl.deleteTexture(t); for (const f of m.boards || []) gl.deleteFramebuffer(f); if (m.depth) gl.deleteRenderbuffer(m.depth);
    canvas.width = w; canvas.height = h; const f = Math.min(3, Math.sqrt(budget / (w * h))), W = Math.round(w * f), H = Math.round(h * f), bw = Math.ceil(W / 4), bh = Math.ceil(H / 4);
    m.place = picture(gl, gl.RGBA16F, W, H, gl.NEAREST); m.look = picture(gl, gl.RGBA8, W, H, gl.LINEAR); m.lines = picture(gl, gl.RGBA8, W, H, gl.LINEAR); m.soft = [picture(gl, gl.RGBA8, bw, bh, gl.LINEAR), picture(gl, gl.RGBA8, bw, bh, gl.LINEAR)]; m.pics = [m.place, m.look, m.lines, ...m.soft];
    m.first = board(gl, m.place, m.look); m.depth = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, m.depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, m.depth);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no 3D here');
    m.second = board(gl, m.lines); m.third = m.soft.map(t => board(gl, t)); m.boards = [m.first, m.second, ...m.third]; Object.assign(m, { size: `${w} ${budget}`, w, h, W, H, bw, bh, css: W / wide });
  }
  /** A device that cannot keep up gets a coarser picture, in up to two steps, instead of a jerky one */
  function pace(dt) {
    if (!dt) return; slow += dt; if (++seenFor < 50) return;
    if (slow / seenFor > .024 && budget > 5e5) budget *= .55; slow = seenFor = 0;
  }
  const bind = (u, at, t) => { gl.activeTexture(gl.TEXTURE0 + at); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, at); };
  const wall = () => { gl.bindVertexArray(made.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const DOWN = { L1: [0, -.06, -.05], R1: [0, -.06, -.05], Touchpad: [0, 0, -.03], Home: [0, 0, -.04], Mute: [0, 0, -.04], Create: [0, 0, -.05], Options: [0, 0, -.05] }, ARROW = { Up: [0, 1], Down: [0, -1], Left: [-1, 0], Right: [1, 0] };

  /** s: at (0 buttons, 10 at an angle, 30 triggers), turn and tilt in degrees, near, aim, press by name, L, R, L2, R2, motors, sand 0-1 (how far it has been laid on the page), drop, before (seconds of ripples a still picture starts with), time in seconds, dt */
  function draw(s) {
    last = s; if (gl.isContextLost()) return; if (!made) build(); pace(s.dt); fit(); const m = made, shape = m.w / m.h;
    const base = chain(spin('x', mix(s.at, [[0, 110], [10, 40], [30, 26]]) - 90), spin('z', mix(s.at, [[0, 0], [10, -36], [30, -168]])), move(0, .12, .1));
    // The whole of it stays in the middle, whichever way it is turned
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [x, y, z] of outline) { const d = 18.6 - (base[2] * x + base[6] * y + base[10] * z + base[14]), a = 4.1667 * (base[0] * x + base[4] * y + base[8] * z + base[12]) / d, b = 4.1667 * shape * (base[1] * x + base[5] * y + base[9] * z + base[13]) / d; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
    const eye = [(x0 + x1) / 2 + s.aim[0], (y0 + y1) / 2 + s.aim[1], s.near * (1 - .06 * s.sand), shape];
    const view = chain(spin('x', s.tilt), spin('y', s.turn), base), [ml, mr] = s.motors;
    // One movement for both: the grips shake up and down, and the page's background is pushed by just that. The heavy left motor turns slower than the light right one; together they run in step
    if (ml > .001) fast = 12; else if (mr > .001) fast = 18; const w = fast * 2 * Math.PI, both = ml > .001 && mr > .001;
    const thump = t => [Math.sin(t * w) * ml * .085 - s.drop * .16, Math.sin(t * w) * mr * (both ? .085 : .065) - s.drop * .16, s.drop > 0 || both ? 1 : 0], [zl, zr] = thump(s.time), round = Math.cos(s.time * w);
    const shake = chain(move(round * (ml + mr) * .022, round * (ml - mr) * .014, (1 - s.sand) * 1.1 * (s.sand > 0) + (zl + zr) / 2), spin('y', (zl - zr) / 4.6 * 57.3), spin('z', round * (ml - mr) * .5)), hold = mul(view, shake);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, m.first); gl.viewport(0, 0, m.W, m.H); gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]); gl.clearBufferfv(gl.COLOR, 1, [0, 0, 0, 0]); gl.clearBufferfv(gl.DEPTH, 0, [1]);
    let { p, u } = m.surface; gl.useProgram(p); gl.uniform4fv(u.eye, eye); gl.uniform1f(u.thick, Math.max(m.W / 1440, .8)); gl.uniform1f(u.cover, s.sand * .93); gl.uniform2f(u.buzz, ml * .6, mr * .6);
    names.forEach((n, i) => {
      const k = s.press[n] || 0; let own = hold, spot = [0, 0, 0, 0], lit = k;
      if (n === 'L2' || n === 'R2') { own = mul(hold, about(0, 1.22, -.12, spin('x', -17 * s[n]))); spot[3] = 2; lit = s[n]; }
      else if (n === 'L3' || n === 'R3') { const x = n === 'L3' ? -1.08 : 1.08, [a, b] = n === 'L3' ? s.L : s.R; own = chain(hold, about(x, -.42, .1, mul(spin('y', a * 21), spin('x', -b * 21))), move(0, 0, -.07 * k)); spot = [x, -.42, .7, 1]; lit = Math.max(k, Math.hypot(a, b) * .35); }
      else if (k) { const d = DOWN[n] || [0, 0, -.075]; own = mul(hold, move(d[0] * k, d[1] * k, d[2] * k)); }
      if (ARROW[n]) spot = [...ARROW[n], .5, 3]; if (n === 'glow') lit = 1;
      gl.uniformMatrix4fv(u.view, false, own); gl.uniform1i(u.id, i); gl.uniform1f(u.lit, lit); gl.uniform4fv(u.spot, spot); gl.bindVertexArray(m.parts[n][0]); gl.drawElements(gl.TRIANGLES, m.parts[n][1], gl.UNSIGNED_SHORT, 0);
    });
    if (floor) floor.draw(s, view, eye, colors, thump, fast);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.second); ({ p, u } = m.edges); gl.useProgram(p); bind(u.place, 0, m.place); bind(u.look, 1, m.look); gl.uniform2f(u.unit, 8.93 / m.W / eye[2], 8.93 / m.W / eye[2]); gl.uniform1i(u.far, Math.max(1, Math.round(m.W * .0035))); wall();
    gl.viewport(0, 0, m.bw, m.bh); ({ p, u } = m.blur); gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.third[0]); bind(u.from, 0, m.look); gl.uniform1i(u.first, 1); gl.uniform2f(u.go, 1, 0); wall();
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.third[1]); bind(u.from, 0, m.soft[0]); gl.uniform1i(u.first, 0); gl.uniform2f(u.go, 0, 1); wall();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, m.w, m.h); ({ p, u } = m.finish); gl.useProgram(p); bind(u.edges, 0, m.lines); bind(u.look, 1, m.look); bind(u.glow, 2, m.soft[1]); gl.uniform2f(u.size, m.w, m.h);
    const thin = v => Math.max(m.W * v, m.css * v / .0014 * .8); gl.uniform3f(u.wide, thin(.0014), thin(.0009), thin(.00075)); gl.uniform3fv(u.text, colors.text); gl.uniform3fv(u.accent, colors.accent); gl.uniform3fv(u.back, colors.under); wall();
  }
  new ResizeObserver(([e]) => { width = e.contentRect.width; }).observe(canvas);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); made = null; }); canvas.addEventListener('webglcontextrestored', () => { if (last) draw({ ...last, dt: 0 }); });
  build(); await rest(); const floor = await makeFloor(head.shell, canvas); return { draw, colors(text, accent, under) { Object.assign(colors, { text, accent, under }); } };
}
