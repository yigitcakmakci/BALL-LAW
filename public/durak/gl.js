// WebGL2 yardımcıları ve gölgelendiriciler. Dünya: x, y zeminde (y aşağı), z yukarı.
const { sin, cos, tan } = Math;

export function program(gl, [vs, fs]) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\n${src}`); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0; i < (gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); }
  return { p, u };
}
// layout: sıradaki niteliklerin boyları. live: her karede yenilenen tampon
export function mesh(gl, data, layout, { live = 0, index = null } = {}) {
  const vao = gl.createVertexArray(), buf = gl.createBuffer(), size = layout.reduce((a, b) => a + b, 0);
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  if (live) gl.bufferData(gl.ARRAY_BUFFER, live * size * 4, gl.DYNAMIC_DRAW); else gl.bufferData(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data), gl.STATIC_DRAW);
  let at = 0; layout.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, size * 4, at * 4); at += n; });
  if (index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
  gl.bindVertexArray(null);
  return { vao, buf, size, n: live ? 0 : data.length / size };
}
export function quads(gl, max) { // dörtgenlerin ortak sırası
  const list = new Uint16Array(max * 6); for (let i = 0; i < max; i++) list.set([0, 1, 2, 0, 2, 3].map((k) => i * 4 + k), i * 6);
  const b = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, list, gl.STATIC_DRAW); return b;
}
export function texture(gl, source, { mip = true } = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  if (mip) { gl.generateMipmap(gl.TEXTURE_2D); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
  return t;
}
// Küçük boy resim: su birikintisindeki yansıma ve dikiz aynası buraya çizilir
export function target(gl) {
  const tex = gl.createTexture(), fbo = gl.createFramebuffer(), depth = gl.createRenderbuffer(), t = { tex, fbo, w: 0, h: 0 };
  t.fit = (w, h) => {
    if (t.w === w && t.h === h) return; t.w = w; t.h = h;
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); for (const k of [gl.TEXTURE_MAG_FILTER, gl.TEXTURE_MIN_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  };
  return t;
}

// Göz: yeri, baktığı yön (a), aşağı eğimi (p), dikey açısı
export function lens({ x, y, z, a, p, fov, aspect, near = 30, far = 9000 }) {
  const f = [cos(a) * cos(p), sin(a) * cos(p), -sin(p)], r = [-sin(a), cos(a), 0], u = [cos(a) * sin(p), sin(a) * sin(p), cos(p)], F = 1 / tan(fov / 2), A = (far + near) / (far - near), B = (-2 * far * near) / (far - near), dot = (v) => v[0] * x + v[1] * y + v[2] * z, m = new Float32Array(16);
  for (let k = 0; k < 3; k++) { m[k * 4] = (r[k] * F) / aspect; m[k * 4 + 1] = u[k] * F; m[k * 4 + 2] = f[k] * A; m[k * 4 + 3] = f[k]; }
  m[12] = (-dot(r) * F) / aspect; m[13] = -dot(u) * F; m[14] = -dot(f) * A + B; m[15] = -dot(f);
  return { m, r, u, f, eye: [x, y, z] };
}
export const project = ({ m }, x, y, z) => { const w = m[3] * x + m[7] * y + m[11] * z + m[15]; return { x: (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, y: (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, w }; };

const LIT = `
uniform vec3 uEye; uniform vec3 uFog; uniform vec2 uHaze; uniform vec4 uBeamA[8]; uniform vec4 uBeamB[8]; uniform int uBeams;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// Farlar: A yer ve yön, B menzil, güç, açı
vec3 beams(vec3 p) {
  vec3 sum = vec3(0);
  for (int i = 0; i < uBeams; i++) {
    vec2 d = p.xy - uBeamA[i].xy; float far = length(d), c = dot(d / max(far, 1.), uBeamA[i].zw), range = uBeamB[i].x;
    float cone = smoothstep(uBeamB[i].z, uBeamB[i].z + .22, c) * smoothstep(range, range * .25, far) * smoothstep(0., 46., far) * exp(-max(p.z - 22., 0.) / 34.);
    sum += vec3(1., .9, .68) * cone * uBeamB[i].y;
  }
  return vec3(1., .95, .84) * (1. - exp(-sum * 1.1)); // üst üste binen farlar patlamasın
}
float haze(vec3 p) { return smoothstep(uHaze.x, uHaze.y, distance(p, uEye)); }
`;

export const GROUND = [`
layout(location=0) in vec2 aP; layout(location=1) in vec4 aS; layout(location=2) in vec3 aRoad; layout(location=3) in vec3 aWalk; layout(location=4) in vec4 aI;
uniform mat4 uM; out vec2 vP; out vec4 vS; out vec3 vRoad; out vec3 vWalk; flat out vec4 vI;
void main() { vP = aP; vS = aS; vRoad = aRoad; vWalk = aWalk; vI = aI; gl_Position = uM * vec4(aP, 0, 1); }`, `
in vec2 vP; in vec4 vS; in vec3 vRoad; in vec3 vWalk; flat in vec4 vI; out vec4 o;
uniform sampler2D uMirror; uniform vec2 uRes; uniform float uT; uniform float uWet;
${LIT}
float line(float x, float w, float aa) { return (1. - smoothstep(w - aa, w + aa, abs(x))) * min(1., w / aa); }
void main() {
  float s = vS.x, off = vS.y, half_ = vS.z, q = abs(off), mat = vI.x, lanes = vI.y, open = vI.z, walk = vI.w, aa = max(fwidth(off), .4), as = max(fwidth(s), .4);
  vec3 c; float wet = 0., rough = 1.; vec2 bend = vec2(0);
  float grain = noise(vP * .35) * .6 + noise(vP * .09) * .4, patches = noise(vP * .011);
  if (mat < .5) { // yol ve kaldırım
    if (q < half_ || open > .5) {
      c = vRoad * (.8 + grain * .34 + patches * .14);
      if (open < .5) {
        float dash = smoothstep(-as, as, 17. - abs(mod(s, 84.) - 42.)), paint = 0.;
        for (float k = 1.; k < 3.; k++) if (k < lanes) paint += line(q - k * 62., 1.7, aa) * dash;
        paint += line(q - half_ + 7., 1.5, aa);
        float worn = .5 + .5 * smoothstep(.3, .62, noise(vP * .12));
        c = mix(c, vec3(.74, .75, .86), min(1., paint) * worn * .8);
        c = mix(c, vec3(.95, .7, .2), line(q - 3.6, 1.6, aa) * worn * .85);
      }
      float puddle = smoothstep(.56, .72, noise(vP * .0085) * .72 + noise(vP * .031) * .28);
      wet = mix(.3, .95, puddle) * uWet; rough = 1. - puddle * .72; c *= 1. - puddle * .3;
    } else {
      if (vS.w < 0.) discard; // kestirmenin ağzı
      vec2 g = abs(fract(vec2(s, q - half_) / 22.) - .5); float joint = max(smoothstep(.5 - aa / 22., .5, g.x), smoothstep(.5 - aa / 22., .5, g.y));
      c = vWalk * (.78 + grain * .26 + .16 * hash(floor(vec2(s, q - half_) / 22.))) * (1. - joint * .4);
      c = mix(c, vWalk * 1.9 + .07, line(q - half_ - 2.5, 2.6, aa)); wet = .2 * uWet;
      if (vS.w < 6.) c = vWalk * 1.8;
    }
  } else if (mat < 1.5) { // ahşap iskele
    float board = s / 13., n = hash(vec2(floor(board), 3.)), gap = smoothstep(.5 - as / 13., .5, abs(fract(board) - .5));
    c = vRoad * (.74 + .42 * n + .22 * noise(vec2(s * .9, off * .05))) * (1. - gap * .6); c = mix(c, vRoad * 2.1, line(q - half_ + 5., 2.4, aa)); wet = .26 * uWet;
  } else if (mat < 2.5) { c = vRoad * (.62 + .5 * grain * patches); wet = 0.; } // arsa
  else { // deniz
    vec2 w = vP * .022; float t = uT * .55, a = noise(w * vec2(1., 2.4) + vec2(t * .7, t)), b = noise(w * vec2(2.1, 3.6) - vec2(t * .8, t * .4));
    c = mix(vec3(.022, .045, .13), vec3(.05, .12, .25), a * b * 1.5); c += vec3(.24, .36, .62) * smoothstep(.76, .92, a * .55 + b * .5) * .42;
    bend = (vec2(a, b) - .5) * .05; wet = 1.; rough = .5;
  }
  vec3 p = vec3(vP, 0); vec3 light = beams(p);
  c = c * (1. + light * 2.5) + light * .03 * (1. - wet * .5);
  if (wet > 0.) { // aynadaki görüntü dikey dağılır: ıslak zemin
    vec2 uv = gl_FragCoord.xy / uRes; float n = noise(vP * .05) - .5; uv += bend + vec2(n * .012, 0) * rough; vec3 m = vec3(0); float sum = 0.;
    for (int i = -2; i <= 3; i++) { float k = float(i), w = 1. / (1. + abs(k) * .55); m += texture(uMirror, uv + vec2(n * .004 * k, k * .02 * rough)).rgb * w; sum += w; }
    float graze = 1. - clamp(dot(normalize(uEye - p), vec3(0, 0, 1)), 0., 1.);
    c += m / sum * wet * (.34 + graze * .75);
  }
  o = vec4(mix(c, uFog, haze(p)), 1);
}`];

// Binalar ve sokak eşyası. aI: tür (0 düz, 1 cephe, 2 çatı, 3 kendi ışığı), tohum, yükseklik, yanan pencere oranı
export const CITY = [`
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aUV; layout(location=3) in vec3 aC; layout(location=4) in vec4 aI; layout(location=5) in vec3 aG;
uniform mat4 uM; uniform float uFlip; out vec3 vP; out vec3 vN; out vec2 vUV; out vec3 vC; out vec3 vG; flat out vec4 vI;
void main() { vP = aP; vN = aN; vUV = aUV; vC = aC; vI = aI; vG = aG; gl_Position = uM * vec4(aP.xy, aP.z * uFlip, 1); }`, `
in vec3 vP; in vec3 vN; in vec2 vUV; in vec3 vC; in vec3 vG; flat in vec4 vI; out vec4 o; uniform float uT; uniform float uFlip;
${LIT}
void main() {
  float kind = vI.x, seed = vI.y; vec3 c, glow = vec3(0);
  float shade = .62 + .38 * dot(vN, normalize(vec3(.35, -.5, .8)));
  if (uFlip < 0. && vP.z < 1.5) discard;
  if (kind > 2.5) { o = vec4(mix(vC, uFog, haze(vP) * .55), 1); return; }
  if (kind < .5) { c = vC * shade * (.55 + .75 * exp(-vP.z / 60.)); c += vG * exp(-vP.z / 46.) * .3; }
  else if (kind < 1.5) {
    float u = vUV.x, z = vUV.y, top = vI.z; c = vC * (.36 + .5 * shade); c += vC * vG * 2.2 * exp(-z / 48.);
    float n = 26. + 10. * fract(seed * 7.13), fl = 33., z0 = 40., au = fwidth(u), az = fwidth(z), blur = clamp(max(au / n, az / fl) * 1.7, 0., 1.);
    if (z > z0 && z < top - 7.) {
      vec2 cell = vec2(floor(u / n), floor((z - z0) / fl)), f = vec2(fract(u / n), fract((z - z0) / fl)); float h = hash(cell + seed), h2 = hash(cell * 1.7 + seed + 9.);
      float w = smoothstep(.2, .2 + au / n + .01, f.x) * smoothstep(.8, .8 - au / n - .01, f.x) * smoothstep(.2, .2 + az / fl + .01, f.y) * smoothstep(.84, .84 - az / fl - .01, f.y);
      vec3 warm = h2 < .55 ? vec3(1., .76, .4) : h2 < .75 ? vec3(1., .9, .68) : h2 < .87 ? vec3(.45, .68, 1.) * (.75 + .25 * step(.5, fract(uT * (.7 + h2) + h * 9.))) : vec3(1., .5, .55);
      float on = step(h, vI.w); vec3 pane = on > .5 ? warm * (.62 + .38 * f.y) : vec3(.07, .08, .17) + vec3(.05, .06, .12) * f.y;
      if (on > .5 && h2 > .3 && h2 < .42) pane *= mix(1., .22, 1. - smoothstep(.13, .15, length((f - vec2(.5, .32)) * vec2(n / fl, 1.)))); // pencerede biri
      if (on > .5) pane *= .55 + .45 * smoothstep(.0, .05, abs(f.x - .5));
      c = mix(c, pane, w * (1. - blur * .5)); glow += on * warm * w * .22;
      c = mix(c, vC * .5, (1. - smoothstep(.0, .06 + az / fl, abs(f.y - .02))) * .5 * (1. - blur));
    } else if (z <= 36. && length(vG) > .02) { // dükkân
      float shopW = 58., i = floor(u / shopW), f = fract(u / shopW), h = hash(vec2(i, seed)), frame = smoothstep(.05, .07, f) * smoothstep(.95, .93, f) * smoothstep(4., 5., z) * smoothstep(31., 30., z);
      vec3 inside = h < .3 ? vec3(.12, .11, .16) * (.7 + .5 * step(.5, fract(z / 4.))) : mix(vec3(1., .8, .5), vG * 1.4 + .2, .35) * (.5 + .4 * noise(vec2(u * .16, z * .22 + seed))); c = mix(c, inside, frame);
    }
    c = mix(c, vC * 1.35, smoothstep(top - 5., top - 4., z));
  } else { float e = min(min(vUV.x, vI.y - vUV.x), min(vUV.y, vI.w - vUV.y)); c = vC * (.5 + .16 * noise(vP.xy * .06)); c = mix(c, vC * 1.25, 1. - smoothstep(4., 5., e)); }
  if (uFlip < 0.) { o = vec4(mix(c * .55 + glow, uFog, haze(vP)), 1); return; }
  c *= 1. + beams(vP) * 2.; o = vec4(mix(c, uFog, haze(vP)), 1);
}`];

// Araçlar, tren, eşya. aC.w malzeme: 0 düz, 1 boya, 2 kendi ışığı, 3 fren lambası, 4 cam, 5 içerisi, 6 yazı
export const MODEL = [`
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aUV;
uniform mat4 uM; uniform mat4 uW; uniform float uFlip; out vec3 vP; out vec3 vN; out vec4 vC; out vec2 vUV;
void main() { vec4 p = uW * vec4(aP, 1); vP = p.xyz; vN = mat3(uW) * aN; vC = aC; vUV = aUV; gl_Position = uM * vec4(p.xy, p.z * uFlip, 1); }`, `
in vec3 vP; in vec3 vN; in vec4 vC; in vec2 vUV; out vec4 o; uniform vec3 uPaint; uniform vec3 uLamp; uniform vec4 uState; uniform sampler2D uText; uniform float uAlpha;
${LIT}
void main() {
  float m = floor(vC.w + .5); vec3 n = normalize(vN), v = normalize(uEye - vP), c = vC.rgb;
  if (m == 2.) { o = vec4(mix(c, uFog, haze(vP) * .5), uAlpha); return; }
  if (m == 3.) { o = vec4(mix(c * (uState.x > .5 ? 1.25 : .5), uFog, haze(vP) * .5), uAlpha); return; }
  if (m == 6.) { vec4 t = texture(uText, vUV); if (t.g < .3) discard; o = vec4(mix(c * t.g + t.r * .4, uFog, haze(vP) * .5), uAlpha); return; }
  if (m == 1.) c *= uPaint;
  float rim = pow(1. - clamp(dot(n, v), 0., 1.), 3.), top = clamp(n.z, 0., 1.);
  vec3 light = vec3(.27, .25, .4) + uLamp * (.25 + .85 * top + .3 * clamp(dot(n, normalize(vec3(v.xy, .6))), 0., 1.)) + beams(vP) * .8;
  if (m == 5.) light = vec3(1.15, .92, .62) * uState.y;
  if (m == 4.) { float shine = pow(clamp(dot(reflect(-v, n), normalize(vec3(.3, -.4, .86))), 0., 1.), 24.); o = vec4(vec3(.45, .6, .95) * .3 + shine * uLamp * 1.6 + rim * .4, 1) * (.16 + rim * .35 + shine * .5) * uAlpha; return; }
  c = c * light + rim * (uLamp * .35 + vec3(.12, .1, .22)) + pow(clamp(dot(reflect(-v, n), normalize(vec3(.3, -.4, .86))), 0., 1.), 18.) * uLamp * .35 * step(.5, m);
  o = vec4(mix(c, uFog, haze(vP)), uAlpha);
}`];

// Göze dönük resimler: topların kafaları, ışık haleleri, duman, ağaçlar. aX: tür (0 göze dönük, 1 yere yatık, 2 ayakta), açı ya da sallanma
export const SPRITE = [`
layout(location=0) in vec3 aP; layout(location=1) in vec2 aO; layout(location=2) in vec2 aUV; layout(location=3) in vec4 aC; layout(location=4) in vec2 aX;
uniform mat4 uM; uniform vec3 uR; uniform vec3 uU; uniform float uFlip; uniform float uT; out vec2 vUV; out vec4 vC; out vec3 vP;
void main() {
  vec3 p = aP; if (aX.x < .5) p += uR * aO.x + uU * aO.y; else if (aX.x < 1.5) { float c = cos(aX.y), s = sin(aX.y); p.xy += vec2(aO.x * c - aO.y * s, aO.x * s + aO.y * c); } else { p += uR * aO.x + vec3(0, 0, aO.y); if (aX.y > 0.) p.z += abs(sin(uT * 5.2 + aX.y * 40.)) * 9.; }
  vP = p; vUV = aUV; vC = aC; gl_Position = uM * vec4(p.xy, p.z * uFlip, 1);
}`, `
in vec2 vUV; in vec4 vC; in vec3 vP; out vec4 o; uniform sampler2D uTex; uniform vec3 uEye; uniform vec3 uFog; uniform vec2 uHaze; uniform float uMode; uniform float uDim;
void main() {
  vec4 t = texture(uTex, vUV) * vC; t.rgb *= vC.a; float h = smoothstep(uHaze.x, uHaze.y, distance(vP, uEye));
  if (uMode < .5) { if (t.a < .4) discard; o = vec4(mix(t.rgb * uDim, uFog * t.a, h), t.a); } // kesik: derinliği var
  else if (uMode < 1.5) o = vec4(t.rgb * (1. - h * .75) * uDim, 0); // ışık: üstüne eklenir
  else o = vec4(mix(t.rgb * uDim, uFog * t.a, h), t.a);
}`];

// Tabelalar: R yazının özü, G parıltısı
export const SIGN = [`
layout(location=0) in vec3 aP; layout(location=1) in vec2 aUV; layout(location=2) in vec4 aC;
uniform mat4 uM; uniform float uFlip; out vec2 vUV; out vec4 vC; out vec3 vP;
void main() { vP = aP; vUV = aUV; vC = aC; gl_Position = uM * vec4(aP.xy, aP.z * uFlip, 1); }`, `
in vec2 vUV; in vec4 vC; in vec3 vP; out vec4 o; uniform sampler2D uText; uniform vec3 uEye; uniform vec2 uHaze; uniform float uT;
void main() {
  vec4 t = texture(uText, vUV); float h = smoothstep(uHaze.x, uHaze.y, distance(vP, uEye)), k = 1.;
  if (vC.a > .9) k = .55 + .45 * step(.08, fract(sin(floor(uT * 11.)) * 43.7)) ; // bozuk neon göz kırpar
  o = vec4((vC.rgb * t.g * 1.05 + (vC.rgb * .4 + .6) * t.r * .85) * k * (1. - h * .8), 0);
}`];

export const SKY = [`
layout(location=0) in vec2 aP; out vec2 v; void main() { v = aP; gl_Position = vec4(aP, .9999, 1); }`, `
in vec2 v; out vec4 o; uniform vec3 uFog; uniform vec3 uDir; uniform vec3 uR; uniform vec3 uU; uniform vec2 uTan; uniform float uFlip;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main() {
  vec3 d = normalize(uDir + uR * v.x * uTan.x + uU * v.y * uTan.y); float up = max(d.z * uFlip, 0.), a = atan(d.y, d.x);
  vec3 c = mix(uFog, vec3(.035, .03, .12), smoothstep(0., .34, up));
  for (float k = 0.; k < 2.; k++) { // ufuktaki şehir: iki sıra, uzaktaki daha soluk
    float n = k < .5 ? 46. : 30., col = floor(a * n + k * 3.7), h = hash(vec2(col + 51., 2. + k)), roof = (k < .5 ? .05 : .022) + .045 * h * h;
    if (up < roof) { vec2 w = vec2(fract(a * n + k * 3.7) * 5., up * 150.), f = abs(fract(w) - .5); float lit = step(.82, hash(vec2(col * 7. + floor(w.x), floor(w.y) + 3.))) * step(f.x, .26) * step(f.y, .3) * step(.012, up); c = uFog * (k < .5 ? 1.12 : .8) + vec3(.6, .44, .28) * lit * (k < .5 ? .22 : .42); }
  }
  vec3 moon = normalize(vec3(.75, -.5, .3)); float m = dot(d, moon); c += vec3(1., .93, .78) * smoothstep(.9991, .9994, m) + vec3(.5, .42, .6) * pow(max(m, 0.), 220.) * .5;
  o = vec4(c, 1);
}`];
