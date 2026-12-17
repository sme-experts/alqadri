(() => {
  const canvas = document.querySelector('#hero-depth');
  const art = canvas.parentElement;
  const hero = art.parentElement;
  const button = hero.querySelector('.hero-motion');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  function enableLayeredMotion() {
    const foreground = document.createElement('img');
    foreground.alt = '';
    foreground.className = 'hero-foreground';
    art.append(foreground);
    let paused = false;
    function syncLayers() {
      button.hidden = motion.matches;
      art.classList.toggle('has-layered-motion', !motion.matches);
      art.classList.toggle('is-paused', paused);
      button.textContent = paused ? 'Play background motion' : 'Pause background motion';
    }
    button.addEventListener('click', () => { paused = !paused; syncLayers(); });
    motion.addEventListener('change', syncLayers);
    foreground.addEventListener('load', syncLayers, {once:true});
    foreground.src = 'assets/hero-cover.webp';
  }
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) { enableLayeredMotion(); return; }

  const vertex = `
    attribute vec3 aSurface;
    uniform vec2 uCover;
    uniform vec2 uCamera;
    uniform float uAspect;
    varying vec2 vTexture;
    varying float vDepth;
    void main() {
      vTexture = aSurface.xy;
      vDepth = aSurface.z;
      vec2 plane = (aSurface.xy - vec2(.5)) * vec2(2., -2.) * uCover;
      plane.x += (1. - uCover.x) * .34;
      vec2 anchored = plane - vec2(.38, -.08);
      float perspective = 1. + vDepth * (.037 + uCamera.x * .014);
      vec2 position = plane + anchored * (perspective - 1.);
      position += uCamera * vec2(.20 / max(uAspect, .8), .083) * vDepth;
      gl_Position = vec4(position * 1.055, 0., 1.);
    }
  `;
  const fragment = `
    precision mediump float;
    uniform sampler2D uImage;
    uniform vec2 uCamera;
    varying vec2 vTexture;
    varying float vDepth;
    void main() {
      vec3 color = texture2D(uImage, vTexture).rgb;
      float highlight = .027 * vDepth * (.5 + uCamera.x * .5);
      gl_FragColor = vec4(color + color * highlight, 1.);
    }
  `;
  const program = gl.createProgram();
  for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { enableLayeredMotion(); return; }
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { enableLayeredMotion(); return; }
  gl.useProgram(program);

  // Soft depth contours for the source image, measured in normalized image coordinates.
  const shapes = [
    [.666,.726,.424,.241,.46], // crate
    [.692,.268,.085,.164,.85], [.598,.354,.104,.139,.85], [.754,.398,.096,.111,.88],
    [.547,.484,.150,.133,.9], [.864,.455,.138,.143,.95], [.700,.533,.174,.121,.95],
    [.943,.873,.143,.187,.73]
  ];
  const columns = 64;
  const rows = 44;
  const vertices = [];
  const indices = [];
  function depth(u, v) {
    let value = .045 + .09 * v;
    for (const [x,y,rx,ry,level] of shapes) {
      const radius = ((u-x)/rx)**2 + ((v-y)/ry)**2;
      const edge = Math.max(0, Math.min(1, (1.28-radius)/.88));
      value = Math.max(value, level * edge * edge * (3-2*edge));
    }
    return value;
  }
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      const u = x/columns, v = y/rows;
      vertices.push(u,v,depth(u,v));
      if (x === columns || y === rows) continue;
      const i = y*(columns+1)+x, next = i+columns+1;
      indices.push(i,next,i+1,i+1,next,next+1);
    }
  }
  const surface = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, surface);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'aSurface');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 0, 0);
  const elements = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  const cover = gl.getUniformLocation(program, 'uCover');
  const camera = gl.getUniformLocation(program, 'uCamera');
  const aspect = gl.getUniformLocation(program, 'uAspect');
  const image = new Image();
  let visible = true, ready = false, paused = false, lost = false, frame = 0;
  let pointerX = 0, pointerY = 0, smoothX = 0, smoothY = 0, time = 0, previous = 0;
  function schedule() {
    if (!frame && ready && visible && !lost && !document.hidden && !motion.matches && !paused) {
      frame = requestAnimationFrame(draw);
    }
  }
  function sync() {
    button.hidden = !ready || motion.matches || lost;
    button.textContent = paused ? 'Play background motion' : 'Pause background motion';
    art.classList.toggle('is-rendering', ready && !motion.matches && !lost);
    if (motion.matches || paused || lost || !visible || document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
    }
    schedule();
  }
  function render() {
    gl.uniform2f(camera, Math.sin(time*.54)*.78 + smoothX*.43, Math.cos(time*.46)*.6 + smoothY*.35);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  }
  function draw(now) {
    frame = 0;
    if (previous) time += Math.min(now-previous, 50)/1000;
    previous = now;
    smoothX += (pointerX-smoothX)*.075;
    smoothY += (pointerY-smoothY)*.075;
    render();
    schedule();
  }
  function resize() {
    if (!ready || lost) return;
    const {width,height} = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const pixels = Math.min(devicePixelRatio || 1, 1.5, 1600/width);
    canvas.width = Math.round(width*pixels);
    canvas.height = Math.round(height*pixels);
    gl.viewport(0,0,canvas.width,canvas.height);
    const displayAspect = width/height;
    const imageAspect = image.width/image.height;
    gl.uniform2f(cover, Math.max(1,imageAspect/displayAspect), Math.max(1,displayAspect/imageAspect));
    gl.uniform1f(aspect, displayAspect);
    render();
  }
  image.onload = () => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    ready = gl.getError() === gl.NO_ERROR;
    if (!ready) { enableLayeredMotion(); return; }
    resize();
    sync();
  };
  image.src = 'assets/hero-cover.webp';
  button.addEventListener('click', () => { paused = !paused; sync(); });
  hero.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || motion.matches || paused) return;
    const box = hero.getBoundingClientRect();
    pointerX = (event.clientX-box.left)/box.width*2-1;
    pointerY = 1-(event.clientY-box.top)/box.height*2;
  }, {passive:true});
  hero.addEventListener('pointerleave', () => { pointerX = pointerY = 0; });
  canvas.addEventListener('webglcontextlost', () => { lost = true; sync(); });
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  new ResizeObserver(resize).observe(hero);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(hero);
})();
