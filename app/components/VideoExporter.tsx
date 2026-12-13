"use client";

import { useRef, useState } from "react";
import { Download, Film, LoaderCircle, MonitorDown } from "lucide-react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";
import type { VideoClip } from "./VideoClipStudio";

type ExportImage = { id: string; file: File; url: string; duration: number; fit: "cover" | "contain"; rotation: number; zoom: number; brightness: number; contrast: number };
type Position = "top" | "center" | "bottom";
type Props = {
  images: ExportImage[];
  videoClips: VideoClip[];
  audioFile: File | null;
  format: "9:16" | "16:9" | "1:1";
  projectName: string;
  audioStartAt: number;
  audioTrimStart: number;
  audioTrimEnd: number;
  audioDuration: number;
  audioVolume: number;
  originalAudioVolume: number;
  subtitleText: string;
  subtitlePosition: Position;
  transition: "fade" | "none";
  onSubtitleTextChange: (value: string) => void;
  onSubtitlePositionChange: (value: Position) => void;
  onTransitionChange: (value: "fade" | "none") => void;
  onOriginalAudioVolumeChange: (value: number) => void;
};

const CORE_VERSION = "0.12.10";
const fadeDuration = 0.35;
function safeFileName(value: string) {
  return value.trim().replace(/[^a-zA-Z0-9-_ğüşöçıİĞÜŞÖÇ ]/g, "").replace(/\s+/g, "-") || "mobil-video";
}
function extOf(file: File) {
  return file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "bin";
}
function imageToPng(image: ExportImage, width: number, height: number): Promise<Uint8Array> {
  return new Promise(async (resolve, reject) => {
    try {
      const bitmap = await createImageBitmap(image.file);
      const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Görsel işleme alanı açılamadı.");
      context.fillStyle = "#0b1020"; context.fillRect(0, 0, width, height);
      const rotation = ((image.rotation % 360) + 360) % 360;
      const quarterTurn = rotation === 90 || rotation === 270;
      const rotatedWidth = quarterTurn ? bitmap.height : bitmap.width;
      const rotatedHeight = quarterTurn ? bitmap.width : bitmap.height;
      const fitScale = image.fit === "cover" ? Math.max(width / rotatedWidth, height / rotatedHeight) : Math.min(width / rotatedWidth, height / rotatedHeight);
      const scale = fitScale * image.zoom / 100;
      context.save(); context.translate(width / 2, height / 2); context.rotate(rotation * Math.PI / 180);
      context.filter = `brightness(${image.brightness}%) contrast(${image.contrast}%)`;
      context.drawImage(bitmap, -(bitmap.width * scale) / 2, -(bitmap.height * scale) / 2, bitmap.width * scale, bitmap.height * scale);
      context.restore(); bitmap.close();
      canvas.toBlob(async blob => { if (!blob) { reject(new Error("Görsel kareye dönüştürülemedi.")); return; } resolve(new Uint8Array(await blob.arrayBuffer())); }, "image/png");
    } catch (error) { reject(error); }
  });
}
async function makeSubtitlePng(text: string, position: Position, width: number, height: number): Promise<Uint8Array> {
  const canvas = document.createElement("canvas"); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Altyazı katmanı oluşturulamadı.");
  ctx.clearRect(0, 0, width, height);
  const fontSize = Math.max(24, Math.round(width * 0.055));
  ctx.font = `700 ${fontSize}px Arial, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  const maxWidth = width * 0.86;
  const words = text.split(/\s+/); const lines: string[] = []; let line = "";
  for (const word of words) {
    const candidate = line ? line + " " + word : word;
    if (ctx.measureText(candidate).width > maxWidth && line) { lines.push(line); line = word; } else line = candidate;
  }
  if (line) lines.push(line);
  const lineHeight = fontSize * 1.28; const blockHeight = lines.length * lineHeight;
  const centerY = position === "top" ? height * 0.14 + blockHeight / 2 : position === "center" ? height / 2 : height * 0.86 - blockHeight / 2;
  const boxWidth = Math.min(maxWidth + 42, Math.max(...lines.map(item => ctx.measureText(item).width)) + 42);
  ctx.fillStyle = "rgba(0,0,0,0.62)"; ctx.beginPath();
  const boxX = (width - boxWidth) / 2, boxY = centerY - blockHeight / 2 - 12, boxH = blockHeight + 24, radius = 12;
  ctx.moveTo(boxX + radius, boxY); ctx.arcTo(boxX + boxWidth, boxY, boxX + boxWidth, boxY + boxH, radius); ctx.arcTo(boxX + boxWidth, boxY + boxH, boxX, boxY + boxH, radius); ctx.arcTo(boxX, boxY + boxH, boxX, boxY, radius); ctx.arcTo(boxX, boxY, boxX + boxWidth, boxY, radius); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.shadowColor = "rgba(0,0,0,.7)"; ctx.shadowBlur = 3;
  lines.forEach((item, index) => ctx.fillText(item, width / 2, centerY - blockHeight / 2 + lineHeight * (index + 0.5)));
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Altyazı resmi hazırlanamadı.")), "image/png"));
  return new Uint8Array(await blob.arrayBuffer());
}

export default function VideoExporter(props: Props) {
  const { images, videoClips, audioFile, format, projectName, audioStartAt, audioTrimStart, audioTrimEnd, audioDuration, audioVolume, originalAudioVolume, subtitleText, subtitlePosition, transition, onSubtitleTextChange, onSubtitlePositionChange, onTransitionChange, onOriginalAudioVolumeChange } = props;
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const [resolution, setResolution] = useState<"720" | "1080">("720");
  const [busy, setBusy] = useState(false); const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState(""); const [error, setError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState(""); const [downloadName, setDownloadName] = useState("");
  const totalDuration = images.reduce((sum, item) => sum + item.duration, 0) + videoClips.reduce((sum, item) => sum + Math.max(0, (item.trimEnd || item.duration) - item.trimStart), 0);

  async function getFFmpeg() {
    if (ffmpegRef.current) return ffmpegRef.current;
    const ffmpeg = new FFmpeg();
    ffmpeg.on("progress", ({ progress: value }) => setProgress(Math.max(0, Math.min(99, Math.round(value * 100)))));
    setMessage("Video motoru hazırlanıyor…");
    const base = `https://unpkg.com/@ffmpeg/core@${CORE_VERSION}/dist/umd`;
    await ffmpeg.load({ coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"), wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm") });
    ffmpegRef.current = ffmpeg; return ffmpeg;
  }

  async function exportVideo() {
    if (!images.length && !videoClips.length) { setError("Dışa aktarmak için en az bir görsel veya video ekle."); return; }
    if (images.some(item => item.duration <= 0) || videoClips.some(item => item.duration <= 0 || (item.trimEnd || item.duration) <= item.trimStart)) { setError("Klip sürelerini ve kesim noktalarını kontrol et."); return; }
    setBusy(true); setProgress(0); setError(""); setMessage("Düzenleme hazırlanıyor…");
    try {
      const ffmpeg = await getFFmpeg();
      const base = resolution === "720" ? 720 : 1080;
      const width = format === "9:16" ? base : format === "16:9" ? Math.round(base * 16 / 9) : base;
      const height = format === "9:16" ? Math.round(base * 16 / 9) : base;
      const videoFiles: string[] = []; const audioFiles: string[] = [];
      const allItems = [
        ...images.map(item => ({ kind: "image" as const, item, duration: item.duration })),
        ...videoClips.map(item => ({ kind: "video" as const, item, duration: Math.max(0, (item.trimEnd || item.duration) - item.trimStart) })),
      ];
      const vfBase = `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30`;
      for (let index = 0; index < allItems.length; index += 1) {
        const entry = allItems[index]; const duration = entry.duration;
        const segment = `segment_${String(index).padStart(4, "0")}.mp4`;
        const audioSegment = `audio_${String(index).padStart(4, "0")}.wav`;
        const fade = transition === "fade" ? Math.min(fadeDuration, duration / 3) : 0;
        const fadeFilter = fade > 0.01 ? `,fade=t=in:st=0:d=${fade.toFixed(3)},fade=t=out:st=${Math.max(0, duration - fade).toFixed(3)}:d=${fade.toFixed(3)}` : "";
        const filter = `${vfBase}${fadeFilter},format=yuv420p`;
        setMessage(`Klip hazırlanıyor: ${index + 1}/${allItems.length}`);
        if (entry.kind === "image") {
          const frame = `still_${String(index).padStart(4, "0")}.png`;
          await ffmpeg.writeFile(frame, await imageToPng(entry.item, width, height));
          const code = await ffmpeg.exec(["-y", "-loop", "1", "-framerate", "30", "-t", duration.toFixed(3), "-i", frame, "-vf", filter, "-an", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "23", "-t", duration.toFixed(3), segment]);
          if (code !== 0) throw new Error("Görsel klip kodlanamadı.");
          await ffmpeg.exec(["-y", "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100", "-t", duration.toFixed(3), "-c:a", "pcm_s16le", "-ar", "44100", "-ac", "2", audioSegment]);
        } else {
          const input = `source_video_${index}.${extOf(entry.item.file)}`;
          await ffmpeg.writeFile(input, new Uint8Array(await entry.item.file.arrayBuffer()));
          const code = await ffmpeg.exec(["-y", "-ss", entry.item.trimStart.toFixed(3), "-i", input, "-t", duration.toFixed(3), "-vf", filter, "-an", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "23", "-t", duration.toFixed(3), segment]);
          if (code !== 0) throw new Error(`Video klibi dönüştürülemedi: ${entry.item.file.name}`);
          const audioCode = await ffmpeg.exec(["-y", "-ss", entry.item.trimStart.toFixed(3), "-i", input, "-t", duration.toFixed(3), "-vn", "-af", `volume=${originalAudioVolume.toFixed(2)},aresample=44100,apad`, "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", audioSegment]);
          if (audioCode !== 0) {
            await ffmpeg.exec(["-y", "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100", "-t", duration.toFixed(3), "-c:a", "pcm_s16le", "-ar", "44100", "-ac", "2", audioSegment]);
          }
        }
        videoFiles.push(segment); audioFiles.push(audioSegment);
      }
      await ffmpeg.writeFile("video_concat.txt", new TextEncoder().encode(videoFiles.map(file => `file '${file}'`).join("\n")));
      await ffmpeg.writeFile("audio_concat.txt", new TextEncoder().encode(audioFiles.map(file => `file '${file}'`).join("\n")));
      setMessage("Klipler birleştiriliyor…");
      if (await ffmpeg.exec(["-y", "-f", "concat", "-safe", "0", "-i", "video_concat.txt", "-c", "copy", "joined_video.mp4"]) !== 0) throw new Error("Video klipleri birleştirilemedi.");
      if (await ffmpeg.exec(["-y", "-f", "concat", "-safe", "0", "-i", "audio_concat.txt", "-c:a", "pcm_s16le", "joined_audio.wav"]) !== 0) throw new Error("Klip sesleri birleştirilemedi.");

      const args = ["-y", "-i", "joined_video.mp4", "-i", "joined_audio.wav"];
      const filters: string[] = [];
      let nextInput = 2;
      let audioLabel = "1:a";
      if (audioFile) {
        const extension = extOf(audioFile); const musicInput = `background_music.${extension}`;
        await ffmpeg.writeFile(musicInput, new Uint8Array(await audioFile.arrayBuffer()));
        args.push("-i", musicInput);
        nextInput += 1;
        const trimStart = Math.max(0, audioTrimStart);
        const trimEnd = audioTrimEnd > trimStart ? audioTrimEnd : (audioDuration || totalDuration);
        const delay = Math.max(0, Math.round(audioStartAt * 1000));
        filters.push(`[2:a]atrim=start=${trimStart.toFixed(3)}:end=${Math.max(trimStart + 0.05, trimEnd).toFixed(3)},asetpts=PTS-STARTPTS,volume=${audioVolume.toFixed(2)},adelay=${delay}:all=1[music]`);
        filters.push("[1:a][music]amix=inputs=2:duration=first:dropout_transition=2[aout]");
        audioLabel = "[aout]";
      }
      if (subtitleText.trim()) {
        const subtitle = "subtitle_overlay.png";
        await ffmpeg.writeFile(subtitle, await makeSubtitlePng(subtitleText.trim(), subtitlePosition, width, height));
        args.push("-loop", "1", "-i", subtitle);
        filters.push(`[0:v][${nextInput}:v]overlay=0:0:shortest=1[vout]`);
        nextInput += 1;
      }
      if (filters.length) args.push("-filter_complex", filters.join(";"));
      args.push("-map", subtitleText.trim() ? "[vout]" : "0:v:0", "-map", audioLabel, "-t", totalDuration.toFixed(3), "-c:v", "libx264", "-preset", "ultrafast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", "mobil-video-output.mp4");
      setMessage("Ses, altyazı ve son video işleniyor…");
      const exitCode = await ffmpeg.exec(args);
      if (exitCode !== 0) throw new Error("Son MP4 dönüştürme işlemi tamamlanamadı.");
      const result = await ffmpeg.readFile("mobil-video-output.mp4");
      if (typeof result === "string") throw new Error("Video dosyası okunamadı.");
      const blob = new Blob([new Uint8Array(result).buffer as ArrayBuffer], { type: "video/mp4" });
      const url = URL.createObjectURL(blob); if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      const name = `${safeFileName(projectName)}.mp4`;
      setDownloadUrl(url); setDownloadName(name); setProgress(100); setMessage("MP4 videon hazır.");
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = name; document.body.appendChild(anchor); anchor.click(); anchor.remove();
    } catch (cause) {
      console.error(cause); setError(cause instanceof Error ? cause.message : "Video oluşturulurken beklenmeyen bir hata oluştu."); setMessage("");
    } finally { setBusy(false); }
  }

  return (
    <section className="export-panel panel">
      <div className="voice-header"><div><span className="step-tag">ADIM 04</span><h2>Videonu dışa aktar</h2><p>Fotoğraf ve kısa videoları birleştir; klip seslerini, müziği ve yazıyı tek MP4 dosyasına işle.</p></div><span className="voice-chip"><Film size={14}/> MP4 EXPORT</span></div>
      <div className="export-options">
        <div className="voice-field"><label>ÇÖZÜNÜRLÜK</label><select value={resolution} onChange={event => setResolution(event.target.value as "720" | "1080")} disabled={busy}><option value="720">HD · 720p</option><option value="1080">Full HD · 1080p</option></select></div>
        <div className="voice-field"><label>KLİP GEÇİŞİ</label><select value={transition} onChange={event => onTransitionChange(event.target.value as "fade" | "none")} disabled={busy}><option value="fade">Kararma / açılma</option><option value="none">Geçiş yok</option></select></div>
        <div className="export-summary"><span>PROJE ÖZETİ</span><strong>{format} · {resolution === "720" ? "HD" : "Full HD"}</strong><small>{images.length} görsel + {videoClips.length} video · {totalDuration.toFixed(1)} sn</small></div>
      </div>
      <div className="export-subtitle-settings">
        <label className="voice-label" htmlFor="export-subtitle">VİDEO ÜZERİNE YAZI / ALTYAZI</label>
        <textarea id="export-subtitle" className="voice-textarea export-subtitle-input" value={subtitleText} onChange={event => onSubtitleTextChange(event.target.value)} placeholder="Videonun üzerinde gösterilecek yazıyı buraya yaz..."/>
        <div className="voice-settings">
          <div className="voice-field"><label>YAZI KONUMU</label><select value={subtitlePosition} onChange={event => onSubtitlePositionChange(event.target.value as Position)}><option value="top">Üst</option><option value="center">Orta</option><option value="bottom">Alt</option></select></div>
          <div className="voice-field"><label>ORİJİNAL VİDEO SESİ · {Math.round(originalAudioVolume * 100)}%</label><input type="range" min="0" max="1" step="0.05" value={originalAudioVolume} onChange={event => onOriginalAudioVolumeChange(Number(event.target.value))}/></div>
        </div>
      </div>
      <button className="primary-button export-button" onClick={exportVideo} disabled={busy || (!images.length && !videoClips.length)}>{busy ? <LoaderCircle size={16} className="export-spinner"/> : <MonitorDown size={16}/>} {busy ? "Video hazırlanıyor…" : "Birleştir ve MP4 oluştur"}</button>
      {busy && <div className="export-progress"><div className="export-progress-label"><span>{message}</span><strong>{progress}%</strong></div><div className="export-progress-track"><span style={{ width: `${progress}%` }}/></div></div>}
      {!busy && message && <p className="export-message">{message}</p>}
      {error && <p className="export-error" role="alert">{error}</p>}
      {downloadUrl && <a className="export-download" href={downloadUrl} download={downloadName}><Download size={15}/> {downloadName} dosyasını indir</a>}
      <p className="export-note">Klip sırası: önce fotoğraflar, ardından video klipleri. Video kliplerinin kendi sesleri ve arka plan müziği ayrı ses seviyeleriyle karıştırılır. Geçiş, klip başı/sonunda kısa kararma-açılmadır; yazı tüm video boyunca seçilen konumda görünür. İşlem tarayıcıda yapılır; uzun ve yüksek çözünürlüklü projeler telefon belleğini zorlayabilir.</p>
    </section>
  );
}
