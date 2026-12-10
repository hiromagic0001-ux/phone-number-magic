/* PHONE MAGIC: 読み取り優先の安定化パッチ */
(() => {
const $ = s => document.querySelector(s);
const params = new URLSearchParams(location.search);

/* 最初は読み取りを優先。画像と読み取り基準画像に同じ描画関数を適用する。 */
alterCell = (d, w, h, cell, delta) => {
  const q = cellRect(cell, w, h);
  for (let y = q.y; y < q.y2; y++) for (let x = q.x; x < q.x2; x++) {
    const i = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, d[i + c] + delta));
  }
};

/* 診断値を消さずに表示し、読み取り失敗の原因を特定できるようにする。 */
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
    ctx.drawImage(video, 0, 0);
    const base = await createCodeBaseCanvas(360, 540);
    const baseline = base.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, 360, 540);
    const work = document.createElement("canvas");
    work.width = 360; work.height = 540;
    const extract = encodingMode === "red" ? extractRedDotPayload : extractPayload;
    const passes = [
      { angles:[0], zooms:[1,.9,1.1,.8,1.2,.7,1.3], shifts:[0,-.04,.04,-.08,.08,-.12,.12] },
      { angles:[-2,2,-4,4,-6,6], zooms:[.85,1,1.15], shifts:[0,-.07,.07,-.14,.14] }
    ];
    let tried = 0, best = {headerMatches:-1,signal:0,length:0,crc:"未判定"};
    let found = null;
    search: for (const pass of passes) {
      for (const angle of pass.angles) for (const zoom of pass.zooms) {
        for (const sy of pass.shifts) for (const sx of pass.shifts) {
          tried++;
          const sample = normalizeGuideFrame(frame, zoom, sx, sy, angle, work);
          const diag = {};
          const candidate = extract(sample, baseline, diag);
          if ((diag.headerMatches ?? -1) > best.headerMatches ||
             ((diag.headerMatches ?? -1) === best.headerMatches && (diag.signal || 0) > best.signal)) {
            best = {...diag, headerMatches:diag.headerMatches ?? -1, signal:diag.signal || 0};
          }
          if (candidate) { found = candidate; break search; }
        }
      }
    }
    if (!found) {
      const detail = encodingMode === "red"
        ? "ドット検出 " + Math.max(0,best.headerMatches) + "/24、信号強度 " + best.signal.toFixed(1) + "、推定長 " + (best.length||0) + "桁、チェック値 " + (best.crc||"未判定")
        : "識別ヘッダー " + Math.max(0,best.headerMatches) + "/24 bit一致、信号強度 " + best.signal.toFixed(1) + "、推定長 " + (best.length||0) + "文字、CRC " + (best.crc||"未判定");
      alert("読み取れませんでした（" + tried + "候補を検査）。\n診断：" + detail + "。\nカード全体を枠内に入れ、画面を明るくして、ピントが合うまで静止してください。");
      return;
    }
    $("#result").textContent = dec.decode(found);
    $("#answer").classList.remove("hidden");
    navigator.vibrate?.(80);
  } catch (e) {
    alert("読み取りエラー：" + (e.message || e));
  } finally {
    button.disabled = false;
    button.textContent = "カードを読み取る";
  }
};

/* ?view=magician でマジシャン画面、?mode=red で赤ドット試験 */
if (params.get("view") === "magician") {
  $("#participant").classList.add("hidden");
  $("#magician h2").after($("#modeButton"), $("#modeHelp"));
} else {
  for (const s of ["#magician", "#modeButton", "#modeHelp"]) $(s).classList.add("hidden");
}
if (params.get("mode") === "red") toggleEncodingMode();

/* 演出文言 */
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