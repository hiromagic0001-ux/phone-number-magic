/* 月のタロット 改造パック。index.html の元の <script> より後で読み込む。 */
(() => {
const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);

/* 1. 絵柄になじませる：模様を薄くし、読み取りに使わない縁をぼかす（?s=24〜60 で濃さ調整） */
const strength = Math.max(24, Math.min(60, Number(params.get("s")) || 40));
alterCell = (d, w, h, cell, delta) => {
  const q = cellRect(cell, w, h), fx = (q.x2 - q.x) * .18, fy = (q.y2 - q.y) * .18;
  for (let y = q.y; y < q.y2; y++) for (let x = q.x; x < q.x2; x++) {
    const k = Math.min(1, (Math.min(x - q.x, q.x2 - 1 - x) + 1) / fx) *
              Math.min(1, (Math.min(y - q.y, q.y2 - 1 - y) + 1) / fy);
    const i = (y * w + x) * 4, add = delta * k * strength / 60;
    for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, d[i + c] + add));
  }
};

/* 2. 読み取り：写真を撮り、金色の枠の四隅をタップして傾き・ゆがみを補正 */
const view = document.createElement("canvas"), guide = document.createElement("p");
view.style.cssText = "width:100%;display:none;touch-action:manipulation;margin-top:12px";
guide.style.textAlign = "center";
$("#captureButton").after(guide, view);
let points = [], still;
const names = ["左上", "右上", "右下", "左下"];
const draw = () => {
  const c = view.getContext("2d");
  c.drawImage(still, 0, 0);
  c.fillStyle = "#0f8";
  for (const [x, y] of points) { c.beginPath(); c.arc(x, y, view.width / 70, 0, 7); c.fill(); }
};
captureMagicCard = async () => {
  const video = $("#camera");
  if (!video.videoWidth) { alert("先にカメラを起動してください。"); return; }
  still = document.createElement("canvas");
  still.width = view.width = video.videoWidth;
  still.height = view.height = video.videoHeight;
  still.getContext("2d").drawImage(video, 0, 0);
  points = []; draw();
  view.style.display = "block";
  $("#answer").classList.add("hidden");
  guide.textContent = "カードのいちばん外側の4つの角をタップ（順番は自由）";
  view.scrollIntoView({ block: "nearest" });
};
captureMagicCard = async () => {
  const video = $("#camera");
  if (!video.videoWidth) { alert("先にカメラを起動してください。"); return; }
  still = document.createElement("canvas");
  still.width = view.width = video.videoWidth; still.height = view.height = video.videoHeight;
  still.getContext("2d").drawImage(video, 0, 0);
  points = []; draw(); view.style.display = "block"; $("#answer").classList.add("hidden");
  guide.textContent = "カードのいちばん外側の4つの角をタップ（順番は自由）";
  view.scrollIntoView({ block: "nearest" });
};
function solve(from, to) {
  const m = [];
  from.forEach(([x, y], i) => {
    const [u, v] = to[i];
    m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let c = 0; c < 8; c++) {
    let r = c;
    for (let k = c + 1; k < 8; k++) if (Math.abs(m[k][c]) > Math.abs(m[r][c])) r = k;
    [m[c], m[r]] = [m[r], m[c]];
    for (let k = 0; k < 8; k++) if (k !== c) {
      const f = m[k][c] / m[c][c];
      for (let n = c; n < 9; n++) m[k][n] -= f * m[c][n];
    }
  }
  return m.map((row, i) => row[8] / row[i]);
}
function warp(src, corners, ix = 1, iy = 1, dx = 0, dy = 0) {
  const h = solve([[ix, iy], [360 - ix, iy], [360 - ix, 540 - iy], [ix, 540 - iy]].map(([x, y]) => [x + dx, y + dy]), corners), out = new ImageData(360, 540);
  for (let y = 0; y < 540; y++) for (let x = 0; x < 360; x++) {
    const d = h[6] * x + h[7] * y + 1;
    const u = Math.max(0, Math.min(src.width - 1, Math.round((h[0] * x + h[1] * y + h[2]) / d)));
    const v = Math.max(0, Math.min(src.height - 1, Math.round((h[3] * x + h[4] * y + h[5]) / d)));
    const a = (y * 360 + x) * 4, b = (v * src.width + u) * 4;
    for (let c = 0; c < 4; c++) out.data[a + c] = src.data[b + c];
  }
  return out;
}
tarotArtPromise = new Promise((resolve, reject) => {
  const art = new Image();
  art.onload = () => resolve(art);
  art.onerror = () => reject(Error("タロット画像を読み込めませんでした。"));
  art.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"720\" height=\"1080\">\n<defs><linearGradient id=\"s\" x2=\"0\" y2=\"1\"><stop stop-color=\"#172440\"/><stop offset=\"1\" stop-color=\"#34506b\"/></linearGradient></defs>\n<rect width=\"720\" height=\"1080\" rx=\"30\" fill=\"#e6d8b4\"/><rect x=\"40\" y=\"105\" width=\"640\" height=\"845\" fill=\"url(#s)\"/>\n<g stroke=\"#1d1712\" stroke-width=\"4\" stroke-linejoin=\"round\">\n<path fill=\"#c9a24f\" d=\"M360 103L372 150 405 120 400 162 445 150 420 182 462 195 420 210 445 242 400 230 405 272 372 242 360 287 348 242 315 272 320 230 275 242 300 210 258 195 300 182 275 150 320 162 315 120 348 150Z\"/><circle cx=\"360\" cy=\"195\" r=\"62\" fill=\"#e3c675\"/>\n<path fill=\"#c49c4c\" d=\"M372 135C325 150 318 180 338 192L322 208 342 212C330 228 345 245 372 255 270 272 270 118 372 135Z\"/><path fill=\"none\" d=\"M335 178q10-7 20 0M333 232q12 5 22 0\"/>\n<path fill=\"#6f7650\" d=\"M40 660Q150 590 270 655T500 640T680 645V950H40Z\"/><path fill=\"#b8a578\" d=\"M78 700V600h66v100zM576 700V600h66v100z\"/><path fill=\"#8c4a37\" d=\"M70 600l41-24 41 24zM568 600l41-24 41 24z\"/><path fill=\"#1d1712\" d=\"M103 640h16v28h-16zM601 640h16v28h-16z\"/>\n<path fill=\"#9a8a45\" d=\"M40 760Q200 700 360 755T680 740V950H40Z\"/><path fill=\"#cdb681\" d=\"M325 870C280 790 410 745 350 690Q320 665 350 635L362 637Q342 668 375 690C450 755 340 800 400 870Z\"/>\n<path fill=\"#a97d4c\" d=\"M120 850L135 790Q130 750 175 735L180 695 195 712 215 700 205 740 235 745 205 765 200 850 182 850 178 805 155 815 150 850Z\"/><path fill=\"#77736a\" d=\"M600 850L585 790Q590 750 545 735L540 695 525 712 505 700 515 740 485 745 515 765 520 850 538 850 542 805 565 815 570 850Z\"/><path fill=\"#41607a\" d=\"M40 885Q200 845 360 870T680 865V950H40Z\"/>\n<g fill=\"#a4472f\"><ellipse cx=\"360\" cy=\"905\" rx=\"22\" ry=\"38\"/><path d=\"M342 885Q300 875 305 835L322 860 330 835Q345 860 350 875ZM378 885Q420 875 415 835L398 860 390 835Q375 860 370 875Z\"/><path fill=\"none\" d=\"M340 900l-35 8M341 920l-30 18M380 900l35 8M379 920l30 18\"/></g><path fill=\"none\" d=\"M70 915h120M520 922h110M230 935h80M425 930h60\"/><path fill=\"none\" stroke-width=\"7\" d=\"M40 105h640v845H40z\"/><rect x=\"19\" y=\"19\" width=\"682\" height=\"1042\" rx=\"18\" fill=\"none\"/></g>\n<g fill=\"#1d1712\" font-family=\"Georgia,serif\" text-anchor=\"middle\"><text x=\"360\" y=\"85\" font-size=\"46\" letter-spacing=\"8\">XVIII</text><text x=\"360\" y=\"1022\" font-size=\"52\" letter-spacing=\"9\">THE MOON</text></g></svg>");
});
const debug = document.createElement("canvas");
debug.style.cssText = "width:100%;display:none";
view.after(debug);
$("#magician h2").textContent = "マジシャン専用カメラ（星・版13）";
/* 星の方式：夜空の14列。各列の明るい星の高さが数字 */
const starAt = (col, row) => [90 + col * 540 / 13, 300 + row * 28];
const check = n => String([...n].reduce((a, c) => (a * 10 + +c) % 97, 0)).padStart(2, "0");
function readStars(img) {
  const light = (x, y) => {
    let t = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const i = ((y + b) * 360 + x + a) * 4;
      t += (img.data[i] + img.data[i + 1] + img.data[i + 2]) / 27;
    }
    return t;
  };
  const values = [];
  for (let col = 0; col < 14; col++) {
    const scores = [];
    for (let row = 0; row < 10; row++) {
      const [x, y] = starAt(col, row).map(v => Math.round(v / 2));
      let max = 0;
      for (let b = -5; b <= 5; b++) for (let a = -6; a <= 6; a++) max = Math.max(max, light(x + a, y + b));
      scores.push(max);
    }
    const sorted = [...scores].sort((a, b) => b - a);
    if (sorted[0] - sorted[1] < 25) return null;
    values.push(scores.indexOf(sorted[0]));
  }
  if (values[0] > 1) return null;
  const phone = values.slice(1, 11 + values[0]).join("");
  return phone.startsWith("0") && check(phone) === values.slice(12).join("") ? phone : null;
}
makeSecretCard = async () => {
  const input = $("#phone"), status = $("#actionStatus");
  const phone = input.value.normalize("NFKC").replace(/[^0-9+]/g, "").replace(/^\\+810?/, "0");
  if (!/^0\\d{9,10}$/.test(phone)) { status.textContent = `0から始まる10〜11桁の電話番号を入力してください。（受け取った内容：「${input.value}」→ ${phone.length}桁）`; return; }
  const canvas = await createCodeBaseCanvas(720, 1080), c = canvas.getContext("2d");
  const dot = (x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  for (let n = 0; n < 110; n++) dot(55 + Math.random() * 610, 150 + Math.random() * 410, .8 + Math.random() * 1.4, "rgba(220,230,255,.35)");
  const digits = [phone.length - 10, ...phone.padEnd(11, "0"), ...check(phone)];
  digits.forEach((d, col) => {
    const [x, y] = starAt(col, +d), halo = c.createRadialGradient(x, y, 4, x, y, 14);
    halo.addColorStop(0, "rgba(255,240,190,.55)"); halo.addColorStop(1, "rgba(255,240,190,0)");
    dot(x, y, 14, halo); dot(x, y, 4.5 + Math.random() * 2, "#fffbe8");
    c.fillStyle = "#e9d493"; c.fillRect(x - 11, y - 1, 22, 2); c.fillRect(x - 1, y - 11, 2, 22); dot(x, y, 4, "#fffbe8");
  });
  const paper = c.getImageData(0, 0, 720, 1080);
  for (let i = 0; i < paper.data.length; i += 4) {
    const grain = (Math.random() - .5) * 22;
    for (let k = 0; k < 3; k++) paper.data[i + k] = Math.max(0, Math.min(255, paper.data[i + k] + grain));
  }
  c.putImageData(paper, 0, 0);
  const small = document.createElement("canvas"); small.width = 360; small.height = 540;
  const sc = small.getContext("2d"); sc.drawImage(canvas, 0, 0, 360, 540);
  if (readStars(sc.getImageData(0, 0, 360, 540)) !== phone) { status.textContent = "カードを作れませんでした。もう一度お試しください。"; return; }
  $("#photoPreview").src = canvas.toDataURL(); $("#cardResult").classList.remove("hidden");
  input.value = ""; input.disabled = true; $("#makeButton").classList.add("hidden"); status.textContent = "月が現れました。";
};
function order(list) {
  const p = [...list].sort((a, b) => a[1] - b[1]);
  const top = p.slice(0, 2).sort((a, b) => a[0] - b[0]);
  const bottom = p.slice(2).sort((a, b) => b[0] - a[0]);
  return [...top, ...bottom];
}
async function decode() {
  const src = still.getContext("2d").getImageData(0, 0, still.width, still.height);
  const fixed = warp(src, order(points));
  guide.textContent = "解析中…";
  await new Promise(r => setTimeout(r, 50));
  let found = readStars(fixed);
  if (!found) {
    /* ずれを少しずつ補正し、一番多く出た番号を採用する */
    const votes = {}, corners = order(points);
    for (const ix of [1, 6, 11, 17]) for (const iy of [1, 6, 11, 17])
      for (const dx of [-5, 0, 5]) for (const dy of [-5, 0, 5]) {
        const n = readStars(warp(src, corners, ix, iy, dx, dy));
        if (n) votes[n] = (votes[n] || 0) + 1;
      }
    const top = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
    found = top && top[1] >= 2 ? top[0] : null;
  }
  debug.width = 360; debug.height = 540;
  debug.getContext("2d").putImageData(fixed, 0, 0);
  debug.style.display = found ? "none" : "block";
  if (found) {
    $("#result").textContent = found;
    $("#answer").classList.remove("hidden");
    guide.textContent = "読み取れました。";
    view.style.display = "none";
  } else {
    guide.textContent = "読み取れませんでした。ボタンで撮り直してください。";
    points = [];
  }
}
view.addEventListener("click", e => {
  if (points.length >= 4) return;
  const r = view.getBoundingClientRect();
  points.push([(e.clientX - r.left) * view.width / r.width, (e.clientY - r.top) * view.height / r.height]);
  draw();
  if (points.length < 4) guide.textContent = "あと" + (4 - points.length) + "か所";
  else decode().catch(err => { guide.textContent = "エラー：" + err.message; });
});

/* 3. 画面の分離：?view=magician でマジシャン用 */
if (params.get("view") === "magician") {
  $("#participant").classList.add("hidden");
  $("#magician h2").after($("#modeButton"), $("#modeHelp"));
} else {
  for (const s of ["#magician", "#modeButton", "#modeHelp"]) $(s).classList.add("hidden");
}
for (const q of ["#modeButton", "#modeHelp"]) $(q).classList.add("hidden");

/* 4. 演出：種明かしになる文言を消し、カードをめくる動きを追加 */
$("h1").nextElementSibling.classList.add("hidden");
$("#participant p").textContent = "番号を思い浮かべながら入力し、カードをめくってください。";
$("#cardResult p").textContent = "あなたのカードは「月」です。";
$("#embedStatus").classList.add("hidden");
$("#photoPreview").alt = "月のタロットカード";
$("main > p.note").textContent = "入力した番号はサーバーへ送信されません。（版13）";
const style = document.createElement("style");
style.textContent = `
#photoPreview{animation:flip 1.1s cubic-bezier(.2,.7,.2,1) both}
@keyframes flip{from{transform:perspective(900px) rotateY(90deg);filter:brightness(2.2)}to{transform:perspective(900px) rotateY(0)}}
@media (prefers-reduced-motion:reduce){#photoPreview{animation:none}}`;
document.head.append(style);
})();