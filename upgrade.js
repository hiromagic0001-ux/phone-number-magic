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
  guide.textContent = "金色の枠の4つの角をタップ（順番は自由）";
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
function warp(src, corners, ix = 6, iy = 6, dx = 0, dy = 0) {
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
const debug = document.createElement("canvas");
debug.style.cssText = "width:100%;display:none";
view.after(debug);
$("#magician h2").textContent = "マジシャン専用カメラ（星・版9）";
/* 星の方式：湖面の14列。各列の明るい星の高さが数字 */
const starAt = (col, row) => [90 + col * 540 / 13, 660 + row * 30];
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
  const phone = input.value.replace(/[-\s()]/g, "");
  if (!/^0\d{9,10}$/.test(phone)) { status.textContent = "0から始まる10〜11桁の電話番号を入力してください。"; return; }
  const canvas = await createCodeBaseCanvas(720, 1080), c = canvas.getContext("2d");
  c.fillStyle = "#08122b";
  c.fillRect(48, 635, 624, 320);
  const dot = (x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  for (let n = 0; n < 90; n++) dot(60 + Math.random() * 600, 645 + Math.random() * 300, 1.5, "#53668f");
  const digits = [phone.length - 10, ...phone.padEnd(11, "0"), ...check(phone)];
  digits.forEach((d, col) => {
    const [x, y] = starAt(col, +d);
    dot(x, y, 7, "#fff6d5");
  });
  const small = document.createElement("canvas");
  small.width = 360; small.height = 540;
  const sc = small.getContext("2d");
  sc.drawImage(canvas, 0, 0, 360, 540);
  if (readStars(sc.getImageData(0, 0, 360, 540)) !== phone) { status.textContent = "カードを作れませんでした。もう一度お試しください。"; return; }
  $("#photoPreview").src = canvas.toDataURL();
  $("#cardResult").classList.remove("hidden");
  input.value = ""; input.disabled = true;
  $("#makeButton").classList.add("hidden");
  status.textContent = "月が現れました。";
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
$("main > p.note").textContent = "入力した番号はサーバーへ送信されません。";
const style = document.createElement("style");
style.textContent = `
#photoPreview{animation:flip 1.1s cubic-bezier(.2,.7,.2,1) both}
@keyframes flip{from{transform:perspective(900px) rotateY(90deg);filter:brightness(2.2)}to{transform:perspective(900px) rotateY(0)}}
@media (prefers-reduced-motion:reduce){#photoPreview{animation:none}}`;
document.head.append(style);
})();