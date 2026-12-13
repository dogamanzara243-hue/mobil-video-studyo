"use client";

import { useRef, useState } from "react";
import { Download, Film, LoaderCircle, MonitorDown } from "lucide-react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { toBlobURL } from "@ffmpeg/util";

type ExportImage = {
  id: string;
  file: File;
  url: string;
  duration: number;
  fit: "cover" | "contain";
  rotation: number;
  zoom: number;
  brightness: number;
  contrast: number;
};

type VideoExporterProps = {
  images: ExportImage[];
  audioFile: File | null;
  format: "9:16" | "16:9" | "1:1";
  projectName: string;
  audioStartAt: number;
  audioTrimStart: number;
  audioTrimEnd: number;
  audioDuration: number;
  audioVolume: number;
};

const CORE_VERSION = "0.12.10";

function safeFileName(value: string) {
  const cleaned = value.trim().replace(/[^a-zA-Z0-9-_ğüşöçıİĞÜŞÖÇ ]/g, "").replace(/\s+/g, "-");
  return cleaned || "mobil-video";
}

function imageToPng(image: ExportImage, width: number, height: number): Promise<Uint8Array> {
  return new Promise(async (resolve, reject) => {
    try {
      const bitmap = await createImageBitmap(image.file);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Görsel işleme alanı açılamadı.");

      context.fillStyle = "#0b1020";
      context.fillRect(0, 0, width, height);

      const rotation = ((image.rotation % 360) + 360) % 360;
      const quarterTurn = rotation === 90 || rotation === 270;
      const rotatedWidth = quarterTurn ? bitmap.height : bitmap.width;
      const rotatedHeight = quarterTurn ? bitmap.width : bitmap.height;
      const fitScale = image.fit === "cover"
        ? Math.max(width / rotatedWidth, height / rotatedHeight)
        : Math.min(width / rotatedWidth, height / rotatedHeight);
      const scale = fitScale * (image.zoom / 100);

      context.save();
      context.translate(width / 2, height / 2);
      context.rotate((rotation * Math.PI) / 180);
      context.filter = `brightness(${image.brightness}%) contrast(${image.contrast}%)`;
      context.drawImage(bitmap, -(bitmap.width * scale) / 2, -(bitmap.height * scale) / 2, bitmap.width * scale, bitmap.height * scale);
      context.restore();
      bitmap.close();

      canvas.toBlob(async blob => {
        if (!blob) {
          reject(new Error("Görsel video karesine dönüştürülemedi."));
          return;
        }
        resolve(new Uint8Array(await blob.arrayBuffer()));
      }, "image/png");
    } catch (error) {
      reject(error);
    }
  });
}

export default function VideoExporter({
  images,
  audioFile,
  format,
  projectName,
  audioStartAt,
  audioTrimStart,
  audioTrimEnd,
  audioDuration,
  audioVolume,
}: VideoExporterProps) {
  const ffmpegRef = useRef<FFmpeg | null>(null);
  const [resolution, setResolution] = useState<"720" | "1080">("720");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [downloadName, setDownloadName] = useState("");

  async function getFFmpeg() {
    if (ffmpegRef.current) return ffmpegRef.current;
    const ffmpeg = new FFmpeg();
    ffmpeg.on("progress", ({ progress: value }) => setProgress(Math.max(0, Math.min(99, Math.round(value * 100)))));
    setMessage("Video motoru hazırlanıyor…");
    const base = `https://unpkg.com/@ffmpeg/core@${CORE_VERSION}/dist/umd`;
    await ffmpeg.load({
      coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"),
      wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm"),
    });
    ffmpegRef.current = ffmpeg;
    return ffmpeg;
  }

  async function exportVideo() {
    if (!images.length) {
      setError("Video oluşturmak için önce en az bir görsel ekle.");
      return;
    }
    if (images.some(image => image.duration <= 0)) {
      setError("Görsel süreleri sıfırdan büyük olmalıdır.");
      return;
    }

    setBusy(true);
    setProgress(0);
    setError("");
    setMessage("Görseller video karelerine hazırlanıyor…");
    try {
      const ffmpeg = await getFFmpeg();
      const base = resolution === "720" ? 720 : 1080;
      const width = format === "9:16" ? base : format === "16:9" ? Math.round(base * 16 / 9) : base;
      const height = format === "9:16" ? Math.round(base * 16 / 9) : base;
      const lines: string[] = [];

      for (let index = 0; index < images.length; index += 1) {
        setMessage(`Görsel hazırlanıyor: ${index + 1}/${images.length}`);
        const fileName = `frame_${String(index).padStart(4, "0")}.png`;
        const bytes = await imageToPng(images[index], width, height);
        await ffmpeg.writeFile(fileName, bytes);
        lines.push(`file '${fileName}'`, `duration ${images[index].duration.toFixed(3)}`);
      }
      const lastName = `frame_${String(images.length - 1).padStart(4, "0")}.png`;
      lines.push(`file '${lastName}'`);
      await ffmpeg.writeFile("timeline.txt", new TextEncoder().encode(lines.join("\n")));

      const totalDuration = images.reduce((sum, image) => sum + image.duration, 0);
      const args = ["-f", "concat", "-safe", "0", "-i", "timeline.txt"];
      if (audioFile) {
        const extension = audioFile.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "audio";
        const audioInput = `source_audio.${extension}`;
        await ffmpeg.writeFile(audioInput, new Uint8Array(await audioFile.arrayBuffer()));
        args.push("-i", audioInput);
        const trimStart = Math.max(0, audioTrimStart);
        const trimEnd = audioTrimEnd > trimStart ? audioTrimEnd : (audioDuration || totalDuration);
        const delay = Math.max(0, Math.round(audioStartAt * 1000));
        args.push(
          "-filter_complex",
          `[1:a]atrim=start=${trimStart.toFixed(3)}:end=${Math.max(trimStart + 0.05, trimEnd).toFixed(3)},asetpts=PTS-STARTPTS,volume=${audioVolume.toFixed(2)},adelay=${delay}:all=1[aout]`,
          "-map", "0:v:0", "-map", "[aout]",
          "-c:a", "aac", "-b:a", "192k",
        );
      } else {
        args.push("-map", "0:v:0", "-an");
      }

      const output = "mobil-video-output.mp4";
      args.push(
        "-t", totalDuration.toFixed(3),
        "-vf", "fps=30,format=yuv420p",
        "-c:v", "libx264",
        "-preset", "ultrafast",
        "-crf", "23",
        "-movflags", "+faststart",
        output,
      );
      setMessage("MP4 video oluşturuluyor…");
      const exitCode = await ffmpeg.exec(args);
      if (exitCode !== 0) throw new Error("Video dönüştürme işlemi tamamlanamadı.");

      setMessage("Video hazırlanıyor…");
      const result = await ffmpeg.readFile(output);
      if (typeof result === "string") throw new Error("Video dosyası okunamadı.");
      const videoBytes = new Uint8Array(result);
      const blob = new Blob([videoBytes.buffer as ArrayBuffer], { type: "video/mp4" });
      const url = URL.createObjectURL(blob);
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      const name = `${safeFileName(projectName)}.mp4`;
      setDownloadUrl(url);
      setDownloadName(name);
      setProgress(100);
      setMessage("MP4 videon hazır.");
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
    } catch (cause) {
      console.error(cause);
      setError(cause instanceof Error ? cause.message : "Video oluşturulurken beklenmeyen bir hata oluştu.");
      setMessage("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="export-panel panel">
      <div className="voice-header">
        <div>
          <span className="step-tag">ADIM 04</span>
          <h2>Videonu dışa aktar</h2>
          <p>Görsellerini ve eklediğin ses dosyasını MP4 videoya dönüştür.</p>
        </div>
        <span className="voice-chip"><Film size={14} /> MP4 EXPORT</span>
      </div>
      <div className="export-options">
        <div className="voice-field">
          <label>ÇÖZÜNÜRLÜK</label>
          <select value={resolution} onChange={event => setResolution(event.target.value as "720" | "1080")} disabled={busy}>
            <option value="720">HD · 720p</option>
            <option value="1080">Full HD · 1080p</option>
          </select>
        </div>
        <div className="export-summary">
          <span>VİDEO FORMATI</span>
          <strong>{format} · {resolution === "720" ? "HD" : "Full HD"}</strong>
          <small>{images.length} görsel · {images.reduce((sum, image) => sum + image.duration, 0).toFixed(1)} saniye · {audioFile ? "Sesli" : "Sessiz"}</small>
        </div>
      </div>
      <button className="primary-button export-button" onClick={exportVideo} disabled={busy || images.length === 0}>
        {busy ? <LoaderCircle size={16} className="export-spinner" /> : <MonitorDown size={16} />}
        {busy ? "Video hazırlanıyor…" : "MP4 videoyu oluştur"}
      </button>
      {busy && <div className="export-progress"><div className="export-progress-label"><span>{message}</span><strong>{progress}%</strong></div><div className="export-progress-track"><span style={{ width: `${progress}%` }} /></div></div>}
      {!busy && message && <p className="export-message">{message}</p>}
      {error && <p className="export-error" role="alert">{error}</p>}
      {downloadUrl && <a className="export-download" href={downloadUrl} download={downloadName}><Download size={15} /> {downloadName} dosyasını indir</a>}
      <p className="export-note">Video tarayıcında FFmpeg WebAssembly ile hazırlanır. İlk kullanımda dönüştürme motoru internetten indirilir. Büyük projeler telefonun belleğine ve işlem gücüne bağlı olarak daha uzun sürebilir.</p>
    </section>
  );
}
