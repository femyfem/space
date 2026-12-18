/* Analytic sphere and ring renderer. Maps are lazy-loaded so the atlas also works over file://. */
const Sky = (() => {
  const maps = {},
    pending = new Map();
  function image(key) {
    if (!pending.has(key))
      pending.set(
        key,
        new Promise((resolve, reject) => {
          const tag = document.createElement('script');
          tag.onload = async () => {
            const img = new Image();
            img.src = maps[key];
            try {
              await img.decode();
              resolve(img);
            } catch (e) {
              reject(e);
            }
            delete maps[key];
            tag.remove();
          };
          tag.onerror = reject;
          if (maps[key]) return void tag.onload();
          tag.src = 'assets/maps/' + key + '.js';
          document.head.append(tag);
        }),
      );
    return pending.get(key);
  }

  const vertex = `
    attribute vec2 pos;
    varying vec2 point;
    uniform vec4 bounds;
    void main(){point=pos; gl_Position=vec4(bounds.xy+pos*bounds.zw,0.,1.);}
  `;
  const fragment = `
    precision highp float;
    varying vec2 point;
    uniform sampler2D surface, extra, lights;
    uniform float tilt, spin, latitude, radius, haze, intensity, wind;
    uniform vec3 air, keyLight, satellite;
    uniform int kind;

    void main(){
      if(max(abs(point.x),abs(point.y))>1.) discard;
      float c=cos(tilt),s=sin(tilt);
      vec2 p=mat2(c,-s,s,c)*point/radius;
      float d=length(p);
      vec3 sun=normalize(vec3(mat2(c,-s,s,c)*keyLight.xy,keyLight.z));
      float h=sin(latitude), k=cos(latitude);
      vec3 axis=vec3(0.,k,h);
      vec4 result=vec4(0.);
      float depth=sqrt(max(0.,1.-d*d));
      vec3 normal=vec3(p,depth);
      float light=dot(normal,sun);
      float daylight=smoothstep(-.18,.62,light);
      if(d<1.){
        vec3 model=vec3(p.x,dot(normal,axis),depth*k-p.y*h);
        vec2 uv=vec2(.5+atan(model.x,model.z)/6.2831853+spin,.5-asin(clamp(model.y,-1.,1.))/3.14159265);
        // Different latitudes of the gas giants travel at slightly different speeds.
        if(kind==4 || kind==2){
          float jet=sin(model.y*26.)*.68+sin(model.y*57.)*.32;
          uv.x+=.014*sin(wind*13.)*jet;
        }
        vec3 color=texture2D(surface,uv).rgb * intensity;
        vec3 night=vec3(.006,.007,.016);
        if(kind==1){
          vec2 cloudUV=uv+vec2(wind*(.78+.22*cos(6.28*uv.y)),.002*sin(uv.y*41.+wind*9.));
          float clouds=texture2D(extra,cloudUV).r;
          color*=1.-.22*texture2D(extra,cloudUV+vec2(-.0025,-.003)).r;
          night+=texture2D(lights,uv).rgb*vec3(1.,.84,.52)*.84;
          color=mix(color*vec3(.94,1.08,1.23),vec3(1.),clouds*.91);
          float ocean=smoothstep(.0,.21,color.b-color.r);
          color+=vec3(.24,.31,.39)*ocean*pow(max(0.,dot(normal,normalize(sun+vec3(0.,0.,1.)))),40.)*(1.-clouds);
        }
        float brightness=pow(max(0.,light+.079),.60);
        if(kind==1 && satellite.z>0.){
          vec3 delta=vec3(mat2(c,-s,s,c)*satellite.xy,satellite.z)-normal;
          float reach=dot(delta,sun);
          float miss=length(delta-sun*reach);
          if(reach>0.)brightness*=.24+.76*smoothstep(.04,.215,miss);
        }
        color=color*brightness+night*(1.-daylight)+.035*color;
        if(kind==1)color-=.5*max(color-vec3(.82),vec3(0.));
        color+=air*pow(1.-depth,2.8)*(.08+daylight)*haze;
        color+=air*.036*pow(1.-depth,1.5);
        if(kind==2){
          float ray=-dot(normal,axis)/dot(sun,axis);
          float r=length(normal+ray*sun);
          if(ray>0. && r>1.19 && r<2.32) color*=1.-.7*texture2D(extra,vec2((r-1.19)/1.13,.5)).a;
        }
        result=vec4(color,1.);
      }else if(d<1.2){
        result=vec4(air,(.12+max(0.,light))*haze*(.66*exp(-85.*(d-1.))+.14*exp(-18.*(d-1.))));
      }
      if(kind==2){
        float z=-p.y*k/h;
        vec3 hit=vec3(p,z);
        float r=length(hit);
        if((d>=1.||z>depth) && r>1.19 && r<2.32){
          vec4 ring=texture2D(extra,vec2((r-1.19)/1.13,.5));
          float t=dot(hit,sun);
          float lit=t>0.?1.:smoothstep(.97,1.04,length(hit-sun*t));
          ring.rgb*=vec3(2.05,1.97,1.82)*(.13+.87*lit);
          ring.a=min(1.,ring.a*1.24);
          if(d<1.) result.rgb=mix(result.rgb,ring.rgb,ring.a);
          else result=ring;
        }
      }
      gl_FragColor=result;
    }
  `;

  const settings = {
    // axial tilt, latitude, longitude, rim intensity, exposure, atmosphere
    earth: [-0.26, 0.26, 0.11, 1.24, 1.08, 0.23, 0.56, 1],
    saturn: [0.39, 0.37, 0, 0.21, 1.17, 1, 0.78, 0.5],
    jupiter: [-0.16, 0.14, 0.2, 0.28, 1.16, 1, 0.78, 0.65],
    mars: [0.36, 0.19, 0, 0.52, 1.2, 1, 0.44, 0.25],
    moon: [-0.12, 0.04, 0.02, 0.035, 1.42, 0.8, 0.8, 1],
    mercury: [0, 0.05, 0.08, 0.045, 1.52, 0.86, 0.85, 1],
    venus: [-0.12, 0.1, 0, 0.48, 1.14, 1, 0.69, 0.34],
    neptune: [0.3, 0.2, 0, 0.8, 1.14, 0.26, 0.53, 1],
    uranus: [1.37, 0.3, 0, 0.65, 1.1, 0.38, 0.94, 1],
  };

  // Relative spin in turns per second, compressed for the atlas.
  const spins = {
    earth: 0.017,
    moon: 0.005,
    mercury: 0.009,
    venus: -0.0065,
    mars: 0.014,
    jupiter: 0.029,
    saturn: 0.024,
    uranus: -0.012,
    neptune: 0.022,
  };
  // Some drivers start the graphics process synchronously on first use. Prime it
  // in a worker so dragging and navigation stay available during that cold start.
  function primeGraphics() {
    if (!window.Worker || !window.OffscreenCanvas) return Promise.resolve();
    const init = () => {
      const gl = new OffscreenCanvas(4, 4).getContext('webgl');
      if (!gl) {
        postMessage(false);
        return;
      }
      onmessage = ({ data }) => {
        const program = gl.createProgram();
        for (const [i, type] of [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].entries()) {
          const shader = gl.createShader(type);
          gl.shaderSource(shader, data[i]);
          gl.compileShader(shader);
          gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        gl.useProgram(program);
        postMessage(gl.getProgramParameter(program, gl.LINK_STATUS));
      };
    };
    return new Promise((resolve) => {
      let worker, timer, url;
      function finish() {
        clearTimeout(timer);
        worker?.terminate();
        if (url) URL.revokeObjectURL(url);
        resolve();
      }
      try {
        url = URL.createObjectURL(
          new Blob(['(' + init.toString() + ')()'], { type: 'text/javascript' }),
        );
        worker = new Worker(url);
        worker.onmessage = worker.onerror = finish;
        timer = setTimeout(finish, 6000);
        worker.postMessage([vertex, fragment]);
      } catch {
        finish();
      }
    });
  }
  const ready = primeGraphics();
  function renderer(canvas, overview = false) {
    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: overview,
      antialias: false,
    });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    gl.useProgram(program);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = {};
    for (const name of 'surface extra lights kind tilt spin latitude radius air haze intensity wind bounds keyLight satellite'.split(
      ' ',
    )) {
      u[name] = gl.getUniformLocation(program, name);
    }
    ['surface', 'extra', 'lights'].forEach((name, i) => gl.uniform1i(u[name], i));
    const materials = new Map();
    let selected,
      token = 0;
    if (overview) {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }
    async function prepare(id) {
      if (materials.has(id)) return;
      const keys =
        id === 'earth' ? [id, 'earth_clouds', 'earth_nightmap'] : id === 'saturn' ? [id, 'rings'] : [id];
      const imgs = await Promise.all(
        keys.map(async (key) => {
          const map = await image(key);
          if (overview && key !== 'rings' && window.createImageBitmap) {
            try {
              return await createImageBitmap(map, {
                resizeWidth: 512,
                resizeHeight: 256,
                resizeQuality: 'high',
              });
            } catch {}
          }
          return map;
        }),
      );
      if (materials.has(id) || gl.isContextLost()) return;
      const textures = imgs.map((img, i) => {
        const tex = gl.createTexture();
        if (overview && img.width > 512 && keys[i] !== 'rings') {
          const small = document.createElement('canvas');
          small.width = 512;
          small.height = 256;
          small.getContext('2d').drawImage(img, 0, 0, 512, 256);
          img = small;
        }
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(
          gl.TEXTURE_2D,
          gl.TEXTURE_WRAP_S,
          img.height === 125 ? gl.CLAMP_TO_EDGE : gl.REPEAT,
        );
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (overview && img.height === 256) {
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        }
        img.close?.();
        return tex;
      });
      materials.set(id, textures);
      if (!overview && materials.size > 3) {
        const old = Array.from(materials.keys()).find((key) => key !== selected && key !== id);
        materials.get(old).forEach((tex) => gl.deleteTexture(tex));
        materials.delete(old);
      }
    }
    async function select(id) {
      const current = ++token;
      await prepare(id);
      if (current === token) selected = id;
    }
    function begin() {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    function draw(
      turn = 0,
      pitch = 0,
      seconds = 0,
      id = selected,
      bounds = [0, 0, 1, 1],
      light = [-0.82, 0.66, 0.45],
      satellite = [0, 0, -1],
    ) {
      const textures = materials.get(id);
      if (!textures) return false;
      if (!overview) begin();
      for (let i = 0; i < 3; i++) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, textures[i] || textures[0]);
      }
      const cfg = settings[id] || settings.earth;
      gl.uniform4fv(u.bounds, bounds);
      gl.uniform3fv(u.keyLight, light);
      gl.uniform3fv(u.satellite, satellite);
      gl.uniform1i(u.kind, id === 'earth' ? 1 : id === 'saturn' ? 2 : id === 'jupiter' ? 4 : 0);
      gl.uniform1f(u.radius, id === 'saturn' ? 0.423 : 0.865);
      gl.uniform1f(u.tilt, cfg[0]);
      gl.uniform1f(u.haze, cfg[3]);
      gl.uniform1f(u.intensity, cfg[4]);
      gl.uniform3f(u.air, ...cfg.slice(5));
      gl.uniform1f(u.spin, cfg[2] + (turn % 1));
      gl.uniform1f(u.wind, seconds * 0.0026);
      let angle = Math.min(1.48, Math.max(-1.48, cfg[1] + pitch));
      gl.uniform1f(u.latitude, Math.abs(angle) < 0.01 ? 0.01 : angle);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    }
    return { select, draw, prepare, begin };
  }
  return { maps, renderer, settings, spins, ready };
})();
