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

/* 2. 読み取り改善：中央に近い候補から試し、途中で何度も撮り直す */
captureMagicCard = async () => {
  const video = $("#camera"), button = $("#captureButton");
  if (!video.videoWidth) { alert("先にカメラを起動してください。"); return; }
  button.disabled = true;
  button.textContent = "読み取り中…そのまま動かさないで";
  $("#answer").classList.add("hidden");
  try {
    const frame = $("#captureCanvas");
    frame.width = video.videoWidth; frame.height = video.videoHeight;
    const ctx = frame.getContext("2d", { willReadFrequently: true });
    const base = await createCodeBaseCanvas(360, 540);
    const baseline = base.getContext("2d").getImageData(0, 0, 360, 540);
    const work = document.createElement("canvas");
    work.width = 360; work.height = 540;
    const extract = encodingMode === "red" ? extractRedDotPayload : extractPayload;
    const zooms = [1, .95, 1.1, .8, 1.25, .65];
    const shifts = [0, -.06, .06, -.12, .12, -.18, .18];
    for (const angle of [0, -2, 2, -4, 4, -6, 6]) {
      for (const zoom of zooms) {
        await new Promise(r => setTimeout(r, 30));
        ctx.drawImage(video, 0, 0);
        const near = angle === 0 ? shifts : shifts.slice(0, 5);
        for (const y of near) for (const x of near) {
          const found = extract(normalizeGuideFrame(frame, zoom, x, y, angle, work), baseline, {});
          if (found) {
            $("#result").textContent = dec.decode(found);
            $("#answer").classList.remove("hidden");
            navigator.vibrate?.(80);
            return;
          }
        }
      }
    }
    alert("読み取れませんでした。相手の画面を明るくし、反射を避けて、カードの四隅を枠に合わせてください。");
  } catch (e) {
    alert("読み取りエラー：" + e.message);
  } finally {
    button.disabled = false;
    button.textContent = "カードを読み取る";
  }
};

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