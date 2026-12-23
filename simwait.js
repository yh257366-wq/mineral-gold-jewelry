(() => {
  const container = document.getElementById("simwait");
  if (!container) { console.error('לא נמצא רכיב עם המזהה "simwait".'); return; }

  const W = 1402, H = 1122;
  container.innerHTML = `<div class="painter-waitframe" role="status"
    aria-label="יוצרים את ההדמיה, זה לוקח כחצי דקה. נא לא לסגור ולא לרענן את הדף">
    <canvas width="${W}" height="${H}" style="display:block;width:100%;max-width:700px;height:auto;margin:0 auto;border-radius:16px"></canvas></div>`;
  const c = container.querySelector("canvas").getContext("2d");
  const make = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });

  const load = src => new Promise((ok, fail) => {
    const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src;
  });
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const TIP = [392, 664];                              // קצה המכחול בתמונה
  const JEWEL = { x: 226, y: 586, w: 250, h: 140 };    // מקום הצמיד על הבד
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = v => v * v * (3 - 2 * v);

  // המסלול של המכחול בזמן הציור
  function path(p) {
    const tri = Math.asin(Math.sin(p * Math.PI * 19)) * 2 / Math.PI;
    return [JEWEL.x + p * JEWEL.w, 674 - p * 46 + tri * 42];
  }

  // מתיחת הזרוע: היד זזה יחד עם המכחול, והשרוול נשאר מחובר לגוף
  function armWarper(img, ox, oy) {
    const cv = make(W, H), gl = cv.getContext("webgl", { premultipliedAlpha: true });
    if (!gl) return null;
    const shader = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s;
    };
    const pr = gl.createProgram();
    gl.attachShader(pr, shader(gl.VERTEX_SHADER,
      `attribute vec2 pos, uv; varying vec2 v;
       void main(){ v = uv; gl_Position = vec4(pos.x/${W}.0*2.0-1.0, 1.0-pos.y/${H}.0*2.0, 0.0, 1.0); }`));
    gl.attachShader(pr, shader(gl.FRAGMENT_SHADER,
      `precision mediump float; varying vec2 v; uniform sampler2D t;
       void main(){ gl_FragColor = texture2D(t, v); }`));
    gl.linkProgram(pr); gl.useProgram(pr);

    // טקסטורה בגודל חזקה של 2 (נדרש ב-WebGL)
    const tex = make(512, 512); tex.getContext("2d").drawImage(img, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);

    const N = 24, grid = [], idx = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const lx = img.width * i / N, ly = img.height * j / N;
      // משקל: 0 ליד המרפק, 1 בכף היד
      const along = ((ox + lx - 780) * -.828 + (oy + ly - 790) * -.56) / 205;
      grid.push({ x: ox + lx, y: oy + ly, u: lx / 512, v: ly / 512, k: clamp(along) });
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i, b = a + 1, d = a + N + 1, e = d + 1;
      idx.push(a, b, d, b, e, d);
    }
    const data = new Float32Array(grid.length * 4);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    [["pos", 0], ["uv", 8]].forEach(([name, offset]) => {
      const l = gl.getAttribLocation(pr, name);
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 16, offset);
    });

    return (dx, dy) => {
      grid.forEach((q, n) => data.set([q.x + dx * q.k, q.y + dy * q.k, q.u, q.v], n * 4));
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      return cv;
    };
  }

  const STARS = [[302,97,34],[1090,99,34],[177,496,22],[214,535,18],[179,569,18],[392,483,14],
                 [446,705,24],[412,758,20],[765,518,14],[722,325,14],[1310,580,18]];
  const TRAILS = [
    [[120,150],[140,260],[260,305],[400,340],[520,385],[600,440]],
    [[740,430],[680,475],[668,545],[700,605],[770,655],[850,690]],
    [[1225,710],[1310,700],[1385,660],[1400,600]]
  ];

  function glow(x, y, r, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,252,225,${a})`);
    g.addColorStop(.35, `rgba(255,210,110,${a * .55})`);
    g.addColorStop(1, "rgba(255,200,80,0)");
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }

  Promise.all(["simwait-bg2.jpg", "simwait-jewel.png", "simwait-arm.png"].map(load)).then(([bg, jewel, arm]) => {
    const warp = armWarper(arm, 385, 493);
    const art = make(W, H), a = art.getContext("2d");
    const IN = 900, PAINT = 10000, BACK = 900, CYCLE = 14000;
    let start;

    function paintArt(p) {
      a.globalCompositeOperation = "source-over";
      a.clearRect(0, 0, W, H);
      if (p <= 0) return;
      a.drawImage(jewel, JEWEL.x, JEWEL.y, JEWEL.w, JEWEL.h);
      if (p >= 1) return;
      // נשאר רק מה שהמכחול כבר עבר עליו
      a.globalCompositeOperation = "destination-in";
      a.lineWidth = 62; a.lineCap = a.lineJoin = "round"; a.strokeStyle = "#000";
      a.beginPath(); a.moveTo(...path(0));
      for (let q = .004; q < p; q += .004) a.lineTo(...path(q));
      a.lineTo(...path(p));
      a.stroke();
    }

    function frame(now) {
      if (!container.offsetParent) { start = undefined; requestAnimationFrame(frame); return; }
      start ??= now;
      const t = now - start, s = t / 1000, m = t % CYCLE;
      const p = calm ? 1 : clamp((m - IN) / PAINT);

      // לאן המכחול צריך להגיע עכשיו
      let target = TIP;
      const mix = (from, to, k) => [from[0] + (to[0] - from[0]) * ease(k), from[1] + (to[1] - from[1]) * ease(k)];
      if (!calm) {
        if (m < IN) target = mix(TIP, path(0), m / IN);
        else if (m < IN + PAINT) target = path(p);
        else target = mix(path(1), TIP, clamp((m - IN - PAINT) / BACK));
      }

      c.drawImage(bg, 0, 0);
      paintArt(p);
      c.globalAlpha = calm ? 1 : clamp((CYCLE - m) / 700);
      c.drawImage(art, 0, 0);
      c.globalAlpha = 1;
      if (warp) c.drawImage(warp(target[0] - TIP[0], target[1] - TIP[1]), 0, 0);
      else c.drawImage(arm, 385, 493);

      if (!calm) {
        c.globalCompositeOperation = "lighter";
        if (p > 0 && p < 1) glow(target[0], target[1], 30, .8);
        STARS.forEach(([x, y, r], i) => {
          const k = Math.pow((Math.sin(s * 2.4 + i * 1.9) + 1) / 2, 3);
          glow(x, y, r * (.6 + k * .6), k * .75);
        });
        TRAILS.forEach((pts, i) => {
          for (let tail = 0; tail < 7; tail++) {
            const u = ((s * .28 + i * .33 - tail * .018 + 1) % 1) * (pts.length - 1);
            const n = Math.floor(u), f = u - n, A = pts[n], B = pts[n + 1];
            glow(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, 26 - tail * 3, .85 - tail * .11);
          }
        });
        c.globalCompositeOperation = "source-over";
        if (container.isConnected) requestAnimationFrame(frame);
      }
    }
    requestAnimationFrame(frame);
  }).catch(e => console.error("טעינת ההנפשה נכשלה.", e));
})();
