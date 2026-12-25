// Two drawings that the graphics card makes: the PC with its x-ray light, and the air behind the scroll story.
// Drawn by the processor they took about 8 ms a picture on a large window, twice what a 240 Hz screen allows
import { HEAD, FLAT, warm, program, picture, board } from './pad.js?v=2';

const N = 1400, FANS = 8, MOST = 200, SMALL = N / 4;
const SPOTS = HEAD + `
uniform vec3 spots[${MOST}]; uniform int many; out vec4 o;   // where the pointer has been: x, y and size, in points of the picture
void main() { vec2 at = gl_FragCoord.xy * ${N / SMALL}.; float dark = 1.;
  for (int i = 0; i < many; i++) { vec3 s = spots[i]; dark *= 1. - clamp((s.z - distance(at, s.xy)) / (s.z * .18), 0., 1.); }
  o = vec4(1. - dark); }`;
const PC = HEAD + `precision highp sampler2DArray;
uniform float size; uniform sampler2D closed, glow, mask; uniform sampler2DArray fans; uniform float fan, open; uniform vec2 from; uniform vec3 a, b, c; out vec4 o;
void main() {
  vec2 at = vec2(gl_FragCoord.x, size - gl_FragCoord.y) * ${N}. / size, uv = at / ${N}.; vec4 shut = open < 1. ? texture(closed, uv) : vec4(0), g = texture(glow, uv);
  float m = texture(mask, uv).r, t = clamp((at.x + at.y - 400.) / 2000., 0., 1.); if (open > 0.) m = max(m, clamp(open * 1500. - distance(at, from) + .5, 0., 1.));
  vec3 tint = t < .5 ? mix(a, b, t * 2.) : mix(b, c, t * 2. - 1.);   // the lights take the colours of the theme
  vec4 lit = vec4(tint * (1. - g.a + g.rgb) * g.a, g.a), inside = min(texture(fans, vec3(uv, fan)) + lit, 1.) * m;
  o = inside + shut * (1. - m) * (1. - inside.a); }`;

/** picture(name) brings a picture ready for the card. The result draws the PC: spots [x, y, size] in points, open 0-1 from a place, the fan's picture, three colours */
export async function drawPC(canvas, load) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false }); if (!gl) throw new Error('no 3D here');
  await warm(gl, [FLAT, SPOTS], [FLAT, PC]);
  let made = null, last = null; const list = new Float32Array(MOST * 3);
  const lay = (at, t, kind = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + at); gl.bindTexture(kind, t); };
  async function build() {
    const m = { spots: program(gl, FLAT, SPOTS), pc: program(gl, FLAT, PC), empty: gl.createVertexArray() };
    const names = ['closed', 'glow', ...Array.from({ length: FANS }, (_, k) => 'fan' + k)], pics = names.map(load); for (const p of pics) p.catch(() => {});
    // Each picture is let go as soon as the graphics card has it: ten of them unpacked are 78 MB
    const put = async p => { const pic = await p, t = picture(gl, gl.RGBA8, pic.width, pic.height, gl.LINEAR); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, pic); pic.close(); return t; };
    m.closed = await put(pics[0]); m.glow = await put(pics[1]); const { width: wide } = await pics[2]; m.mask = picture(gl, gl.R8, SMALL, SMALL, gl.LINEAR); m.board = board(gl, m.mask);
    m.fans = gl.createTexture(); lay(3, m.fans, gl.TEXTURE_2D_ARRAY); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, wide, wide, FANS);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
    for (let k = 0; k < FANS; k++) {   // one in each frame, so the page does not stop for them
      const pic = await pics[k + 2]; gl.bindTexture(gl.TEXTURE_2D_ARRAY, m.fans); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, k, wide, wide, 1, gl.RGBA, gl.UNSIGNED_BYTE, pic); pic.close(); await new Promise(requestAnimationFrame);
    }
    gl.bindVertexArray(m.empty); made = m; if (last) draw(last);
  }
  let size = N;   // as many points as the screen shows, never more than the pictures have
  const fit = () => { const w = Math.min(N, Math.round((canvas.clientWidth || N) * Math.min(devicePixelRatio || 1, 2))); if (Math.abs(w - size) > 2) { canvas.width = canvas.height = size = w; if (last) draw(last); } };
  function draw(s) {
    last = s; if (!made || gl.isContextLost()) return; const m = made, spots = s.spots.slice(-MOST); spots.forEach((p, i) => list.set(p, i * 3));
    gl.bindFramebuffer(gl.FRAMEBUFFER, m.board); gl.viewport(0, 0, SMALL, SMALL); gl.useProgram(m.spots.p); gl.uniform3fv(m.spots.u['spots[0]'], list); gl.uniform1i(m.spots.u.many, spots.length); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const { p, u } = m.pc; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, size, size); gl.useProgram(p); gl.uniform1f(u.size, size);
    lay(0, m.closed); lay(1, m.glow); lay(2, m.mask); lay(3, m.fans, gl.TEXTURE_2D_ARRAY); gl.uniform1i(u.closed, 0); gl.uniform1i(u.glow, 1); gl.uniform1i(u.mask, 2); gl.uniform1i(u.fans, 3);
    gl.uniform1f(u.fan, s.fan); gl.uniform1f(u.open, s.open); gl.uniform2fv(u.from, s.from); gl.uniform3fv(u.a, s.colors[0]); gl.uniform3fv(u.b, s.colors[1]); gl.uniform3fv(u.c, s.colors[2]); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); made = null; }); canvas.addEventListener('webglcontextrestored', build);
  await build(); fit(); new ResizeObserver(fit).observe(canvas); return draw;
}

const LINES = 30, STEPS = 160;
const AIR = HEAD + `
uniform vec2 size; uniform float wind, around, fine; out float off; out float x; flat out float strong;
float high(float at, float l) { float u = l / ${LINES - 1}. * 2. - 1., c = at / size.x - .5, bulge = exp(-c * c * 7.) * around;
  return size.y * (.5 + u * .55 + sign(u) * bulge * .34 * (1. - abs(u))) + sin(at * .0042 - wind * 3. + l * .22) * size.y * .045 + sin(at * .0017 + wind * 1.7 + l * .09) * size.y * .06; }
void main() { float l = float(gl_InstanceID), side = float(gl_VertexID & 1) * 2. - 1., at = size.x * float(gl_VertexID >> 1) / ${STEPS}.;
  vec2 way = normalize(vec2(2., high(at + 1., l) - high(at - 1., l))), here = vec2(at, high(at, l)) + vec2(-way.y, way.x) * side * 2.;
  off = side * 2.; x = at / size.x; strong = .14 + .2 * abs(sin(l * 1.7 + wind)); gl_Position = vec4(here.x / size.x * 2. - 1., 1. - here.y / size.y * 2., 0, 1); }`;
const INK = HEAD + `
in float off; in float x; flat in float strong; uniform float fine; uniform vec3 a, b; out vec4 o;
void main() { float v = strong * clamp((.75 - abs(off)) * fine + .5, 0., 1.); o = vec4(mix(a, b, x) * v, v); }`;

/** The lines of air. The result draws them: size of the stage, wind, how far they give way to the picture, two colours */
export async function drawAir(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false }); if (!gl) throw new Error('no 3D here');
  await warm(gl, [AIR, INK]); let made; const build = () => { made = program(gl, AIR, INK); gl.bindVertexArray(gl.createVertexArray()); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); made = null; }); canvas.addEventListener('webglcontextrestored', build); build();
  const most = matchMedia('(max-width: 900px)').matches ? 1.5 : 2;
  return (w, h, wind, around, colors) => {
    if (!made || gl.isContextLost()) return; const k = Math.min(devicePixelRatio || 1, most), W = Math.round(w * k), H = Math.round(h * k), { p, u } = made;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.viewport(0, 0, W, H); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(p); gl.uniform2f(u.size, w, h); gl.uniform1f(u.wind, wind); gl.uniform1f(u.around, around); gl.uniform1f(u.fine, k);
    gl.uniform3fv(u.a, colors[0]); gl.uniform3fv(u.b, colors[1]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (STEPS + 1) * 2, LINES);
  };
}
