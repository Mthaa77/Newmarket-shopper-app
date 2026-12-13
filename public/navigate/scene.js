import * as T from './three.module.min.js';

// A local, forward-facing view. Scene units have no conversion to metres.
// Chainage advances along the selected polyline, unfolded into the camera frame.
export function concourse(canvas, context) {
  const renderer = new T.WebGLRenderer({ canvas, context, antialias: true, alpha: false });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(62, 1, 0.06, 95);
  scene.background = new T.Color(0xfff9ec);
  scene.fog = new T.FogExp2(0xfff8ed, 0.025);
  const sky = new T.HemisphereLight(0xfff8ed, 0xcebdac, 2.03);
  scene.add(sky);
  const sun = new T.DirectionalLight(0xffebca, 2.05);
  sun.position.set(-5, 10, 4);
  scene.add(sun);
  let seed = 45;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cube = new T.BoxGeometry(),
    ball = new T.SphereGeometry(1, 8, 6),
    cylinder = new T.CylinderGeometry(0.84, 0.67, 1, 32);
  const batches = new Map(),
    obj = new T.Object3D();
  function add(geo, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, lit = true) {
    const key = geo.uuid + lit;
    if (!batches.has(key)) batches.set(key, { geo, lit, parts: [] });
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(rx, ry, rz);
    obj.updateMatrix();
    batches.get(key).parts.push([obj.matrix.clone(), new T.Color(color)]);
  }
  const box = (...args) => add(cube, ...args);
  const glow = (...args) => add(cube, ...args, 0, 0, 0, false);
  function plane(mat, x, y, z, w, h, rotation = 0) {
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotation;
    scene.add(mesh);
    return mesh;
  }
  function painted(draw, size = 512) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    draw(c.getContext('2d'), size);
    const tex = new T.CanvasTexture(c);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return new T.MeshBasicMaterial({ map: tex });
  }
  const glass = painted((g, n) => {
    const grad = g.createLinearGradient(0, 0, n * 0.28, n);
    ['#9fc0db', '#edf8ff', '#6d8ba2', '#bdcee0', '#567080'].forEach((x, i) =>
      grad.addColorStop(i / 4, x),
    );
    g.fillStyle = grad;
    g.fillRect(0, 0, n, n);
    for (let i = -4; i < 8; i++) {
      g.fillStyle = '#ffffff76';
      g.beginPath();
      g.moveTo(i * 95, 0);
      g.lineTo(i * 95 + 24, 0);
      g.lineTo(i * 95 - 95, n);
      g.lineTo(i * 95 - 120, n);
      g.fill();
    }
  });
  glass.transparent = true;
  glass.opacity = 0.22;
  glass.depthWrite = false;
  const art = ['#be512b', '#254762', '#788870'].map((tone, i) =>
    painted((g, n) => {
      g.fillStyle = ['#fff1d4', '#e6eff3', '#ffe6c1'][i];
      g.fillRect(0, 0, n, n);
      g.fillStyle = '#f3ad50';
      g.beginPath();
      g.arc(270, 165, 100, 0, 7);
      g.fill();
      for (const [j, fill] of [tone, '#dd925c', '#20384a'].entries()) {
        g.fillStyle = fill;
        g.beginPath();
        g.moveTo(0, n);
        g.lineTo(0, 185 + j * 104);
        g.bezierCurveTo(220, 355 + j * 95, 290, 60 + j * 136, n, 200 + j * 116);
        g.lineTo(n, n);
        g.fill();
      }
      g.strokeStyle = '#fff5d9';
      g.lineWidth = 4;
      for (let j = 0; j < 15; j++) {
        g.beginPath();
        g.arc(330, 530, 50 + j * 10, 3.22, 6.2);
        g.stroke();
      }
    }),
  );
  const navy = '#173753',
    bronze = '#a66b42',
    oak = '#d79b64';
  // Timber soffits, recessed lighting and glazed bays
  for (const s of [-1, 1]) {
    box(navy, s * 5.65, 4.22, -19, 2.7, 1.18, 52);
    box('#77543b', s * 4.84, 5.23, -19, 3.5, 0.22, 52);
    box('#f5eddd', s * 3.12, 5.36, -19, 0.19, 0.46, 52);
    glow('#fff3cc', s * 3.21, 5.05, -19, 0.15, 0.04, 52);
    for (let i = 0; i < 23; i++)
      box(i % 3 === 0 ? '#bd7747' : oak, s * (3.35 + i * 0.135), 5.08, -19, 0.084, 0.14, 52);
    for (let j = -1; j < 8; j++) {
      const z = -j * 6 - 1.7 + (s === 1 ? 1.8 : 0);
      const k = (j + 4 + s) % 3;
      box('#3a3028', s * 6.1, 1.93, z, 0.15, 3.85, 6);
      box('#e9d6b9', s * 5.3, 0.05, z, 2, 0.1, 6);
      box(k === 0 ? '#254865' : '#c98d52', s * 5.95, 1.91, z, 0.12, 3.6, 5.86);
      box(navy, s * 4.51, 2.05, z - 3, 0.62, 4.1, 0.42);
      box('#254b70', s * 4.21, 2.25, z - 3, 0.07, 4.5, 0.28);
      box('#bc9161', s * 4.165, 2.25, z - 3, 0.018, 4.5, 0.024);
      box(k === 1 ? '#234d77' : navy, s * 4.35, 3.94, z, 0.23, 0.92, 5.95);
      box('#122c47', s * 4.44, 0.15, z, 0.26, 0.3, 6);
      glow('#fff2c5', s * 4.29, 3.48, z, 0.13, 0.052, 5.7);
      glow('#ffe4a4', s * 5.1, 3.36, z, 1.43, 0.07, 5.65);
      glow('#ffdb92', s * 4.36, 0.32, z, 0.065, 0.044, 5.8);
      for (let i = -2; i <= 2; i++) {
        const t = z + i * 1.07;
        if (i % 2 !== 0) box(navy, s * 4.48, 1.9, t, 0.1, 3.36, 0.065);
        if (i !== 0) {
          box('#ffdf9e', s * 5.76, 1.94, t, 0.05, 2.85, 0.07);
          for (let l = 0; l < 4; l++) {
            const y = 0.62 + l * 0.68;
            box('#edd4a5', s * 5.55, y, t, 0.62, 0.063, 1.05);
            glow('#fff1ba', s * 5.32, y - 0.05, t, 0.04, 0.03, 1.05);
            for (let q = 0; q < 4; q++) {
              const h = 0.14 + random() * 0.29;
              box(
                ['#c66934', '#fbe1a9', '#543729', '#fff0cd', '#617665'][Math.floor(random() * 5)],
                s * 5.48,
                y + h / 2 + 0.04,
                t - 0.39 + q * 0.23,
                0.24,
                h,
                0.16,
              );
            }
          }
        }
      }
      const side = (-s * Math.PI) / 2;
      plane(art[k], s * 5.04, 1.93, z, 1.92, 2.86, side);
      plane(glass, s * 4.43, 1.82, z, 5.76, 3.24, side);
      // Slim timber fins separate display windows
      for (let i = 0; i < 8; i++)
        box(i % 2 ? oak : bronze, s * 4.12, 2.39, z + 2.19 + i * 0.098, 0.19, 4.78, 0.066);
      for (let i = 0; i < 3; i++) {
        box('#293134', s * 3.84, 5, z - 2 + i * 2, 0.18, 0.12, 0.18);
        glow('#ffffe3', s * 3.84, 4.92, z - 2 + i * 2, 0.13, 0.05, 0.13);
      }
    }
  }
  // Continuous pitched roof with an open, luminous central skylight
  const skyPane = painted((g, n) => {
    const a = g.createLinearGradient(0, 0, n, 0);
    a.addColorStop(0, '#fffef4');
    a.addColorStop(0.44, '#a9daf5');
    a.addColorStop(1, '#fffeef');
    g.fillStyle = a;
    g.fillRect(0, 0, n, n);
  });
  const roof = plane(skyPane, 0, 6.6, -18, 9, 54);
  roof.rotation.x = Math.PI / 2;
  for (let j = -2; j < 17; j++) {
    const z = 4 - j * 3;
    for (const s of [-1, 1]) {
      box('#fff9ee', s * 1.57, 5.9, z, 3.39, 0.17, 0.16, 0, 0, s * -0.35);
      box('#efebe2', s * 2.94, 5.57, z, 0.13, 0.68, 0.14);
      box('#fff9ed', s * 1.6, 6.11, z, 0.08, 0.16, 3.02);
      if (j % 2 === 0) box('#bc8655', s * 2.77, 5.08, z, 1.46, 0.14, 0.24, 0, 0, -s * 0.69);
    }
  }
  box('#faf3e6', 0, 6.43, -18, 0.17, 0.18, 54);
  // Foliage and tapered stone planters stay far outside the central lane.
  const planters = [
    [-3.27, -2.9],
    [3.32, -6.55],
    [-3.23, -14.8],
    [3.22, -19],
    [-3.2, -26],
    [3.3, -31],
  ];
  for (const [x, z] of planters) {
    add(cylinder, '#d5c4ac', x, 0.44, z, 0.82, 0.88, 0.82);
    add(cylinder, '#534833', x, 0.89, z, 0.76, 0.04, 0.76);
    add(cylinder, '#945f38', x, 1.44, z, 0.102, 1.36, 0.102);
    for (let i = 0; i < 14; i++) {
      const a = random() * Math.PI * 2,
        r = 0.4 + random() * 0.54,
        y = 2 + random() * 0.95;
      const u = Math.cos(a) * r,
        v = Math.sin(a) * r;
      add(
        cylinder,
        '#76502d',
        x + u / 2,
        1.53 + (y - 1.53) / 2,
        z + v / 2,
        0.03,
        Math.hypot(y - 1.53, r),
        0.03,
        0,
        -a,
        -Math.atan2(r, y - 1.53),
      );
      for (let l = 0; l < 48; l++) {
        const dx = random() - 0.5,
          dy = random() - 0.5,
          dz = random() - 0.5;
        if (dx * dx + dy * dy + dz * dz > 0.245) continue;
        add(
          ball,
          ['#365a2e', '#769542', '#577d3b', '#a5ae54', '#264731'][Math.floor(random() * 5)],
          x + u + dx,
          y + dy,
          z + v + dz,
          0.075,
          0.175,
          0.043,
          random() * 3,
          a,
          random() * 3,
        );
      }
    }
    for (let i = 0; i < 40; i++)
      add(
        ball,
        '#516c32',
        x + (random() - 0.5) * 0.78,
        0.99,
        z + (random() - 0.5) * 0.78,
        0.07,
        0.28,
        0.08,
        random() * 2,
        random() * 3,
        random(),
      );
  }
  // A softly backlit glazed screen closes the distant vista.
  box('#f4e1b9', 0, 3, -42, 13, 7, 0.25);
  for (let i = -6; i <= 6; i++) {
    box(navy, i, 0.6 + 2.1, -41.75, 0.075, 5.4, 0.18);
    glow('#e9f6fc', i + 0.5, 3.1, -41.84, 0.92, 4.8, 0.08);
  }
  for (const y of [0.7, 3.3, 5.4]) box(navy, 0, y, -41.71, 12, 0.09, 0.1);
  for (const { geo, lit, parts } of batches.values()) {
    const mesh = new T.InstancedMesh(
      geo,
      lit ? new T.MeshLambertMaterial() : new T.MeshBasicMaterial(),
      parts.length,
    );
    parts.forEach(([m, c], i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, c);
    });
    scene.add(mesh);
  }
  const reflection = new T.WebGLRenderTarget(512, 288);
  const mirror = camera.clone();
  const floor = plane(
    new T.ShaderMaterial({
      uniforms: {
        reflected: { value: reflection.texture },
        resolution: { value: new T.Vector2() },
        pots: { value: planters.map((p) => new T.Vector2(...p)) },
      },
      vertexShader: `
     varying vec3 world;
     void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}
   `,
      fragmentShader: `
    varying vec3 world;
    uniform sampler2D reflected;
    uniform vec2 resolution,pots[6];
    float hash(vec2 a){
      vec3 p=fract(vec3(a.xyx)*.1031);
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float noise(vec2 p){
      vec2 f=smoothstep(0.,1.,fract(p)),i=floor(p);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec2 p=world.xz,uv=gl_FragCoord.xy/resolution;
      float dist=distance(cameraPosition,world);
      vec2 tile=p/vec2(1.45,.98)+.5;
      float grain=noise(p*3.)*.035+noise(p*25.)*.045+hash(uv*resolution)*.038;
      vec3 col=vec3(.69,.61,.49)+grain+hash(floor(tile))*.095;
      vec2 d=abs(fract(tile)-.5);
      float w=min(.1,.0018*dist);
      col*=1.-.38*smoothstep(.494-w,.5,max(d.x,d.y))*min(1.,6./dist);
      float stripe=abs(fract((p.y+p.x*.61)/3.)-.5);
      float light=smoothstep(.034,.063,stripe)*smoothstep(-2.,-1.85,p.x)*(1.-smoothstep(3.88,4.,p.x));
      col*=mix(vec3(.71,.74,.8),vec3(1.19,1.15,1.08),light);
      col*=1.-.46*smoothstep(3.4,4.6,abs(p.x));
      for(int i=0;i<6;i++)col*=.48+.52*smoothstep(.48,1.24,length(p-pots[i]));
      vec2 coord=vec2(uv.x,1.-uv.y)+(grain-.06)*.17;
      // Directional cast shadows under the trees.
      for(int i=0;i<6;i++){
        vec2 q=(p-pots[i]-vec2(.79,-.63))*vec2(.72,1.);
        col*=.84+.16*smoothstep(.55,1.04,length(q)+noise(q*6.)*.28);
      }
      vec3 shine=vec3(0.);
      for(int i=-3;i<=3;i++)shine+=texture2D(reflected,coord+vec2(0.,float(i)*.012)).rgb/7.;
      col=mix(col,shine,.15+smoothstep(3.,17.,dist)*.23);
      col=mix(col,vec3(1.,.96,.89),1.-exp(-.0011*dist*dist));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
    }),
    0,
    0,
    -19,
    15,
    58,
  );
  floor.rotation.x = -Math.PI / 2;
  const ribbon = plane(
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 p;void main(){vec4 v=modelMatrix*vec4(position,1.);p=v.xz;gl_Position=projectionMatrix*viewMatrix*v;}`,
      fragmentShader: `varying vec2 p;
   void main(){
     float x=abs(p.x),edge=smoothstep(.29,.31,x);
     float v=abs(mod(p.y-x*1.42+.8,2.35)-1.175);
     float arrow=(1.-smoothstep(.095,.114,v))*(1.-smoothstep(.173,.185,x));
     vec3 c=mix(vec3(.003,.128,.96),vec3(.045,.52,1.),smoothstep(.21,.29,x));
     c=mix(c,vec3(.94,1.,1.),arrow);
     gl_FragColor=vec4(c,mix(.97,.43*exp(-10.*(x-.31)),edge));
     #include <colorspace_fragment>
   }`,
    }),
    0,
    0.009,
    -8,
    1.45,
    16,
  );
  ribbon.rotation.x = -Math.PI / 2;
  const pool = plane(
    painted((g, n) => {
      const a = g.createRadialGradient(256, 256, 0, 256, 256, 252);
      a.addColorStop(0, '#fff5ac');
      a.addColorStop(0.46, '#ffab20');
      a.addColorStop(0.5, '#fff6af');
      a.addColorStop(0.56, '#ffaf20');
      a.addColorStop(1, '#ffa80000');
      g.fillStyle = a;
      g.fillRect(0, 0, n, n);
    }),
    0,
    0.018,
    -16,
    3.1,
    3.1,
  );
  pool.rotation.x = -Math.PI / 2;
  pool.material.transparent = true;
  const beam = plane(
    painted((g, n) => {
      const a = g.createLinearGradient(0, 0, 0, n);
      a.addColorStop(0, '#ffb93400');
      a.addColorStop(1, '#ffbb3788');
      g.fillStyle = a;
      g.fillRect(0, 0, n, n);
    }),
    0,
    1.1,
    -16,
    0.85,
    2.2,
  );
  beam.material.transparent = true;
  return (progress, length, adaptive) => {
    const W = canvas.clientWidth,
      H = canvas.clientHeight;
    if (!W || !H) return;
    const ratio = Math.min(devicePixelRatio, 1.6, Math.sqrt((adaptive?260000:2100000) / (W * H)));
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
    if (canvas.width !== Math.floor(W * ratio) || canvas.height !== Math.floor(H * ratio))
      renderer.setSize(W, H, false);
    renderer.getDrawingBufferSize(floor.material.uniforms.resolution.value);
    camera.aspect = W / H;
    camera.fov = W / H < 0.85 ? 79 : 60;
    camera.updateProjectionMatrix();
    // A trailing camera stops short, keeping the frontage pool in the frame.
    const setback = W / H < 0.85 ? 4.6 : 7;
    const travel = (length - setback) * progress;
    camera.position.set(0, 1.65, -travel);
    // Off-axis projection leaves clear space for the route sheet.
    camera.setViewOffset(W, H, 0, H * (W < 720 ? 0.135 : 0.084), W, H);
    mirror.copy(camera);
    mirror.position.y = -camera.position.y;
    mirror.setViewOffset(W, H, 0, -camera.view.offsetY, W, H);
    pool.position.z = beam.position.z = -length;
    const remaining = length - travel;
    ribbon.scale.y = Math.max(0.01, remaining - 0.15) / 16;
    ribbon.position.z = -length + Math.max(0.01, remaining - 0.15) / 2;
    floor.visible = ribbon.visible = pool.visible = beam.visible = false;
    renderer.setRenderTarget(reflection);
    renderer.render(scene, mirror);
    renderer.setRenderTarget(null);
    floor.visible = true;
    ribbon.visible = pool.visible = beam.visible = true;
    renderer.render(scene, camera);
    const point = new T.Vector3(0, 0, -length).project(camera);
    return Math.min(H * 0.65, ((1 - point.y) * H) / 2);
  };
}
