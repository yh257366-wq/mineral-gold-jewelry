(() => {
  const container = document.getElementById("simwait");
  if (!container) { console.error('לא נמצא רכיב עם המזהה "simwait".'); return; }

  container.innerHTML = `<div class="waitframe painter-waitframe" role="status"
    aria-label="יוצרים את ההדמיה, זה לוקח כחצי דקה. נא לא לסגור ולא לרענן את הדף">
    <canvas width="1402" height="1122" style="display:block;width:100%;max-width:700px;height:auto;margin:0 auto;border-radius:16px"></canvas></div>`;
  const cv = container.querySelector("canvas"), c = cv.getContext("2d");

  const load = src => new Promise((ok, fail) => {
    const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src;
  });
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // כוכבים מנצנצים: x, y, גודל
  const STARS = [[190,135,30],[1140,128,40],[80,92,16],[545,385,18],[835,412,14],[770,332,13],
                 [630,455,15],[1335,545,20],[240,540,24],[404,520,24],[485,735,30],[303,772,18],
                 [1100,268,18],[1190,233,16],[1195,342,18]];
  // נקודות על שובלי האור
  const TRAILS = [
    [[100,190],[260,250],[430,285],[550,375],[510,420],[430,442]],
    [[840,412],[730,440],[690,475],[745,520],[850,550],[905,585]],
    [[1215,600],[1300,660],[1345,725],[1300,775]]
  ];

  function glow(x, y, r, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,252,225,${a})`);
    g.addColorStop(.35, `rgba(255,210,110,${a * .55})`);
    g.addColorStop(1, "rgba(255,200,80,0)");
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function star(x, y, r, a) {
    glow(x, y, r * 1.3, a * .8);
    c.fillStyle = `rgba(255,255,240,${a})`;
    c.beginPath(); c.moveTo(x, y - r);
    [[x + r, y], [x, y + r], [x - r, y], [x, y - r]].forEach(([px, py]) => c.quadraticCurveTo(x, y, px, py));
    c.fill();
  }

  Promise.all([load("simwait-bg.jpg"), load("simwait-art.jpg"), load("simwait-hand.png")]).then(([bg, art, hand]) => {
    const PAINT = 9000, CYCLE = 12500;
    let start;

    function frame(now) {
      start ??= now;
      const t = now - start, s = t / 1000, m = t % CYCLE;
      const p = calm ? 1 : Math.min(m / PAINT, 1);
      c.drawImage(bg, 0, 0);

      // הצמיד מצטייר משמאל לימין, ונמוג לפני הסבב הבא
      const fade = calm ? 1 : Math.min(1, (CYCLE - m) / 700);
      const edge = p * (art.width + 40);
      for (let x = 0; x < art.width; x += 5) {
        const a = Math.max(0, Math.min(1, (edge - x) / 40));
        if (!a) break;
        c.globalAlpha = a * fade;
        const w = Math.min(5, art.width - x);
        c.drawImage(art, x, 0, w, art.height, 160 + x, 560, w, art.height);
      }
      c.globalAlpha = 1;

      // היד והמכחול: תנועה סביב שרוול החולצה
      const move = calm ? 0 : (p < 1 ? 1 : .25);
      c.save();
      c.translate(690, 655);
      c.rotate(move * (Math.sin(s * 5.2) * .024 + Math.sin(s * 2.1) * .014));
      c.translate(-690, -655);
      c.drawImage(hand, 400, 495);
      c.restore();

      if (!calm) {
        c.globalCompositeOperation = "lighter";
        STARS.forEach(([x, y, r], i) => {
          const k = Math.pow((Math.sin(s * 2.4 + i * 1.9) + 1) / 2, 3);
          star(x, y, r * (.5 + k * .7), k * .9);
        });
        TRAILS.forEach((pts, i) => {
          for (let tail = 0; tail < 7; tail++) {
            const u = ((s * .28 + i * .33 - tail * .018 + 1) % 1) * (pts.length - 1);
            const n = Math.floor(u), f = u - n, A = pts[n], B = pts[n + 1];
            glow(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, 26 - tail * 3, .85 - tail * .11);
          }
        });
        c.globalCompositeOperation = "source-over";
        requestIfVisible();
      }
    }
    function requestIfVisible() { if (container.isConnected) requestAnimationFrame(frame); }
    requestAnimationFrame(frame);
  }).catch(() => console.error("טעינת תמונות ההנפשה נכשלה."));
})();
