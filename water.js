// Two flowing bands with soft reflections. CSS carries the motion before
// the first frame and on devices where a graphics context is unavailable.
(() => {
  const canvas = document.querySelector('#water');
  const sky = canvas.parentElement;
  const control = document.querySelector('#motion');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active = !reduced.matches, raf = 0, last = 0, elapsed = 0;
  let tx = 0, ty = 0, mx = 0, my = 0;
  let draw, sizeDirty = true;

  const vertex = `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = vec2(position.x, -position.y) * 0.5;
      gl_Position = vec4(position,0.,1.);
    }`;
  const fragment = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    varying vec2 uv;
    uniform float t;
    uniform vec2 mouse;
    uniform float portrait;

    float glow(float d, float width) {
      float r = d / width;
      return 1. / (1. + r*r);
    }

    // A broad fold has a soft shadow on one side and a strip of light
    // along the ridge. Its changing width follows the bend of the wave.
    vec3 fold(vec3 light, float d, float flow, vec3 blue, vec3 aqua) {
      float width = .135 + .045 * sin(flow);
      float v = d / width;
      float shine = .5 + .5 * sin(flow + 1.3);
      vec3 middle = mix(blue, aqua, .2 + .75 * shine);
      vec3 body = mix(middle,blue,smoothstep(-.8,.58,v));
      body = mix(body,aqua,smoothstep(.35,1.3,v));
      vec3 col = mix(light, body, glow(v,.91));
      col = mix(col, vec3(.96,1.,1.), (.34+.43*shine) * glow(v+.98,.22));
      col = mix(col, vec3(.78,.97,1.), .54 * glow(v-1.42,.43));
      col += vec3(.092,.098,.12) * glow(v+.90,.06);
      return col;
    }
    void main() {
      vec2 p = uv - mouse * .093;
      p.x *= mix(1.,.84,portrait);
      p.y *= mix(.92,1.2,portrait);

      // Moving coordinates bend the bands rather than sliding an image.
      float a = sin(4.4*p.y + 1.07*t + .45*sin(t*.71));
      float b = cos(4.8*p.x - .91*t + 1.25*p.y);
      p += vec2(.122*a + .045*b, .118*b + .036*a);
      float curl = sin(5.1*p.y + 2.7*p.x - t*1.14);
      p.x += .048*curl;
      p.y += .036*cos(6.6*p.x + 2.4*p.y + t*1.29);

      float sky = .5 + .5*sin(3.6*p.x+3.1*p.y+.87*t);
      vec3 col = mix(vec3(.48,.78,1.),vec3(.86,.95,1.),sky);
      col = mix(col,vec3(.99,1.,1.),.78*glow(p.x-.33*p.y+.08*a,.29));

      float left = -.87*p.x + .39*p.y - .30 + .088*sin(5.4*p.y-t*.77);
      float right = .8*p.x + .50*p.y - .34 + .096*cos(5.8*p.x+t*.72);
      col = fold(col, left, p.y*5.7+t*.96, vec3(.028,.22,.71),vec3(.13,.66,1.));
      col = fold(col, right, p.x*5.-t*1.05, vec3(.072,.35,.92),vec3(.31,.91,1.));

      float crest = p.y + .40 - .12*sin(4.9*p.x+t*1.18) + .11*p.x;
      col = mix(col,vec3(.38,.67,1.),glow(crest,.13)*.61);
      col = mix(col,vec3(.89,1.,1.),glow(crest-.112,.05)*.69);
      col = mix(col,vec3(.93,.975,1.),.58*(1.-smoothstep(.06,.43,length(uv*vec2(1.16,.85)))));
      // A subpixel dither avoids visible stripes across long gradients.
      float noise = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.005837))));
      gl_FragColor = vec4(col + (noise-.5)*.009,1.);
    }`;

  function createRenderer() {
    const gl = canvas.getContext('webgl', {
      alpha:false, antialias:false, depth:false, stencil:false, powerPreference:'low-power'
    });
    if (!gl) return null;
    const program = gl.createProgram();
    function attach(type, code) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,code);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,vertex);
    attach(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return null;
    }
    gl.useProgram(program);
    const pos = gl.getAttribLocation(program,'position');
    const time = gl.getUniformLocation(program,'t');
    const mouse = gl.getUniformLocation(program,'mouse');
    const portrait = gl.getUniformLocation(program,'portrait');
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1, 3,-1, -1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
    return () => {
      if (sizeDirty) {
        const w = Math.max(1,canvas.clientWidth), h = Math.max(1,canvas.clientHeight);
        const scale = Math.min(window.devicePixelRatio || 1,1.5,Math.sqrt(770000/(w*h)),2048/Math.max(w,h));
        canvas.width = Math.max(1,Math.round(w*scale));
        canvas.height = Math.max(1,Math.round(h*scale));
        gl.viewport(0,0,canvas.width,canvas.height);
        gl.uniform1f(portrait,Math.max(0,Math.min(1,(1.1-w/h)*2)));
        sizeDirty = false;
      }
      gl.uniform1f(time,elapsed);
      gl.uniform2f(mouse,mx,my);
      gl.drawArrays(gl.TRIANGLES,0,3);
    };
  }

  function tick(now) {
    if (!active || document.hidden || !draw) return;
    raf = requestAnimationFrame(tick);
    if (last && now - last < 15) return;
    const dt = last ? Math.min((now-last)/1000,.065) : 0;
    elapsed += dt;
    last = now;
    const ease = 1 - Math.exp(-dt*5);
    mx += (tx-mx)*ease;
    my += (ty-my)*ease;
    draw();
  }
  function sync() {
    cancelAnimationFrame(raf);
    last = 0;
    sky.classList.toggle('play',active);
    sky.classList.toggle('paused',!active || document.hidden);
    control.classList.toggle('resume',!active);
    control.title = active ? 'Приостановить фон' : 'Запустить фон';
    control.setAttribute('aria-label',control.title);
    if (active && !document.hidden && draw) raf = requestAnimationFrame(tick);
  }
  function init() {
    sizeDirty = true;
    try {
      draw = createRenderer();
      if (draw) draw();
    } catch { draw = null; }
    sky.classList.toggle('rendering',Boolean(draw));
    sync();
  }
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pageshow',sync);
  window.addEventListener('resize',() => {
    sizeDirty = true;
    if (!active && draw) draw();
  },{passive:true});
  window.addEventListener('pointermove',e => {
    if (!active) return;
    tx = e.clientX / innerWidth * 2 - 1;
    ty = e.clientY / innerHeight * 2 - 1;
  },{passive:true});
  function center() { tx = ty = 0; }
  document.addEventListener('pointerleave',center);
  window.addEventListener('pointerup',e => { if (e.pointerType !== 'mouse') center(); });
  window.addEventListener('pointercancel',center);
  canvas.addEventListener('webglcontextlost',e => {
    e.preventDefault();
    draw = null;
    sky.classList.remove('rendering');
    sync();
  });
  canvas.addEventListener('webglcontextrestored',init);
  reduced.addEventListener?.('change',() => { active = !reduced.matches; sync(); });
  control.addEventListener('click',() => { active = !active; sync(); });
  control.hidden = false;
  init();
})();
