"use client";

import { useRef, useState } from "react";
import { Film, Plus, Trash2, ArrowUp, ArrowDown, Scissors } from "lucide-react";

export type VideoClip = { id: string; file: File; url: string; duration: number; trimStart: number; trimEnd: number };

type Props = { clips: VideoClip[]; onChange: (clips: VideoClip[]) => void };

export default function VideoClipStudio({ clips, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = clips.find(clip => clip.id === selectedId) ?? clips[0] ?? null;
  const total = clips.reduce((sum, clip) => sum + Math.max(0, (clip.trimEnd || clip.duration) - clip.trimStart), 0);

  function addFiles(files: FileList | File[]) {
    const valid = Array.from(files).filter(file => file.type.startsWith("video/"));
    if (!valid.length) return;
    const added = valid.map(file => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file), duration: 0, trimStart: 0, trimEnd: 0 }));
    onChange([...clips, ...added]);
  }
  function update(id: string, patch: Partial<VideoClip>) { onChange(clips.map(clip => clip.id === id ? { ...clip, ...patch } : clip)); }
  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= clips.length) return;
    const next = [...clips]; [next[index], next[target]] = [next[target], next[index]]; onChange(next);
  }
  function remove(id: string) {
    const clip = clips.find(item => item.id === id);
    if (clip) URL.revokeObjectURL(clip.url);
    onChange(clips.filter(item => item.id !== id));
  }

  return (
    <section className="panel video-clip-panel">
      <div className="voice-header">
        <div><span className="step-tag">VİDEO KLİPLERİ</span><h2>Kısa videoları düzenle ve birleştir</h2><p>Birden fazla kısa video yükle, önizle, kesim noktalarını belirle ve sıralarını ayarla. Dışa aktarmada fotoğrafların ardından bu klipler eklenir.</p></div>
        <button className="secondary-button" onClick={() => inputRef.current?.click()}><Plus size={15}/> Video ekle</button>
      </div>
      <input ref={inputRef} className="hidden-input" type="file" accept="video/*" multiple onChange={event => { if (event.target.files) addFiles(event.target.files); event.currentTarget.value = ""; }}/>
      {clips.length > 0 ? <>
        <div className="video-clip-list">{clips.map((clip, index) => <div className={"video-clip-row " + (selected?.id === clip.id ? "selected" : "")} key={clip.id}>
          <button className="video-clip-select" onClick={() => setSelectedId(clip.id)}><Film size={16}/><span><strong>{clip.file.name}</strong><small>{clip.duration ? Math.max(0, (clip.trimEnd || clip.duration) - clip.trimStart).toFixed(1) + " sn · " : ""}{(clip.file.size / 1024 / 1024).toFixed(1)} MB</small></span></button>
          <div className="video-clip-actions"><button className="icon-button" title="Yukarı taşı" onClick={() => move(index, -1)}><ArrowUp size={14}/></button><button className="icon-button" title="Aşağı taşı" onClick={() => move(index, 1)}><ArrowDown size={14}/></button><button className="icon-button" title="Klibi kaldır" onClick={() => { remove(clip.id); if (selectedId === clip.id) setSelectedId(null); }}><Trash2 size={14}/></button></div>
          <video className="video-clip-thumb" src={clip.url} muted playsInline preload="metadata" onLoadedMetadata={event => { const duration = Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0; if (duration && clip.duration !== duration) update(clip.id, { duration, trimEnd: clip.trimEnd === 0 ? duration : Math.min(clip.trimEnd, duration) }); }}/>
        </div>)}</div>
        {selected && <div className="video-clip-editor">
          <video className="video-clip-preview" src={selected.url} controls playsInline preload="metadata"/>
          <div className="video-trim-grid">
            <label>BAŞLANGIÇ · {selected.trimStart.toFixed(1)} sn<input type="range" min="0" max={Math.max(0.1, selected.duration)} step="0.1" value={Math.min(selected.trimStart, selected.duration || 0)} onChange={event => update(selected.id, { trimStart: Math.min(Number(event.target.value), selected.trimEnd || selected.duration) })}/></label>
            <label>BİTİŞ · {(selected.trimEnd || selected.duration).toFixed(1)} sn<input type="range" min="0" max={Math.max(0.1, selected.duration)} step="0.1" value={Math.min(selected.trimEnd || selected.duration, selected.duration || 0)} onChange={event => update(selected.id, { trimEnd: Math.max(Number(event.target.value), selected.trimStart) })}/></label>
            <p className="audio-hint"><Scissors size={13}/> Toplam video klip süresi: {total.toFixed(1)} saniye.</p>
          </div>
        </div>}
      </> : <button className="audio-dropzone" onClick={() => inputRef.current?.click()}><Film size={22}/><strong>Kısa videolarını yükle</strong><span>Birden fazla video seçebilirsin · MP4 önerilir</span></button>}
    </section>
  );
}
