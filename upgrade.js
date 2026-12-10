/* 月のタロット 改造パック。index.html の元の <script> より後で読み込む。 */
(() => {
const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);

/* 1. 絵柄になじませる：模様を薄くし、読み取りに使わない縁をぼかす（?s=24〜60 で濃さ調整） */
/* 実機で読み取り成功した強度60を初期値として維持 */
const strength = Math.max(24, Math.min(60, Number(params.get("s")) || 60));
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
  for (const [x, y] of points) { c.beginPath(); c.arc(x, y, view.width / 150, 0, 7); c.fill(); }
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
  guide.textContent = "金色の枠の「左上」の角をタップ（撮り直しはボタン）";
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
    if (Math.abs(m[c][c]) < 1e-10) throw Error("四隅の指定が不正です。もう一度撮影してください。");
    for (let k = 0; k < 8; k++) if (k !== c) {
      const f = m[k][c] / m[c][c];
      for (let n = c; n < 9; n++) m[k][n] -= f * m[c][n];
    }
  }
  return m.map((row, i) => row[8] / row[i]);
}
function warp(src, corners) {
  const h = solve([[6, 6], [354, 6], [354, 534], [6, 534]], corners), out = new ImageData(360, 540);
  for (let y = 0; y < 540; y++) for (let x = 0; x < 360; x++) {
    const d = h[6] * x + h[7] * y + 1;
    if (Math.abs(d) < 1e-10) continue;
    const u = Math.max(0, Math.min(src.width - 1, Math.round((h[0] * x + h[1] * y + h[2]) / d)));
    const v = Math.max(0, Math.min(src.height - 1, Math.round((h[3] * x + h[4] * y + h[5]) / d)));
    const a = (y * 360 + x) * 4, b = (v * src.width + u) * 4;
    for (let c = 0; c < 4; c++) out.data[a + c] = src.data[b + c];
  }
  return out;
}
async function decode() {
  guide.textContent = "解析中…";
  await new Promise(r => setTimeout(r, 50));
  try {
    const base = await createCodeBaseCanvas(360, 540);
    const baseline = base.getContext("2d").getImageData(0, 0, 360, 540);
    const src = still.getContext("2d").getImageData(0, 0, still.width, still.height);
    const extract = encodingMode === "red" ? extractRedDotPayload : extractPayload;
    const attempt = corners => {
      const d = {};
      const found = extract(warp(src, corners), baseline, d);
      return { found, score: (d.headerMatches || 0) * 10 + (d.signal || 0) };
    };
    let corners = points.map(p => [...p]), best = attempt(corners);
    const unit = Math.hypot(corners[1][0] - corners[0][0], corners[1][1] - corners[0][1]) / 348;
    for (const step of [8, 5, 3, 2, 1]) {
      for (let i = 0; i < 4 && !best.found; i++) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const next = corners.map(p => [...p]);
          next[i][0] += dx * step * unit; next[i][1] += dy * step * unit;
          const r = attempt(next);
          if (r.found || r.score > best.score) { best = r; corners = next; }
          if (r.found) break;
        }
      }
      await new Promise(r => setTimeout(r, 20));
    }
    if (best.found) {
      $("#result").textContent = dec.decode(best.found);
      $("#answer").classList.remove("hidden");
      guide.textContent = "読み取れました。";
      view.style.display = "none";
    } else {
      guide.textContent = "読み取れませんでした。ボタンで撮り直してください。";
      points = [];
    }
  } catch (err) {
    guide.textContent = "解析エラー：" + (err.message || err);
  }
}
view.addEventListener("click", e => {
  if (points.length >= 4) return;
  const r = view.getBoundingClientRect();
  points.push([(e.clientX - r.left) * view.width / r.width, (e.clientY - r.top) * view.height / r.height]);
  draw();
  if (points.length < 4) guide.textContent = "次は「" + names[points.length] + "」の角をタップ";
  else decode().catch(err => { guide.textContent = "エラー：" + err.message; });
});

/* 3. 画面の分離：?view=magician でマジシャン用 */
if (params.get("view") === "magician") {
  $("#participant").classList.add("hidden");
  $("#magician h2").after($("#modeButton"), $("#modeHelp"));
} else {
  for (const s of ["#magician", "#modeButton", "#modeHelp"]) $(s).classList.add("hidden");
}
if (params.get("mode") === "red") toggleEncodingMode();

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