"use client";

import { useRef, useState } from "react";
import { Film, Plus, Trash2, ArrowUp, ArrowDown, Scissors } from "lucide-react";

type Clip = { id: string; file: File; url: string; duration: number; trimStart: number; trimEnd: number };

export default function VideoClipStudio() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [clips, setClips] = useState<Clip[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const selected = clips.find(clip => clip.id === selectedId) ?? clips[0] ?? null;
  const total = clips.reduce((sum, clip) => sum + Math.max(0, clip.trimEnd - clip.trimStart), 0);

  function addFiles(files: FileList | File[]) {
    const valid = Array.from(files).filter(file => file.type.startsWith("video/"));
    if (!valid.length) { setNotice("Lütfen MP4 veya desteklenen bir video dosyası seç."); return; }
    const added = valid.map(file => ({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file), duration: 0, trimStart: 0, trimEnd: 0 }));
    setClips(current => [...current, ...added]);
    setSelectedId(added[0].id);
    setNotice(valid.length + " video klibi eklendi.");
  }

  function updateSelected(patch: Partial<Clip>) {
    if (!selected) return;
    setClips(current => current.map(clip => clip.id === selected.id ? { ...clip, ...patch } : clip));
  }

  function move(index: number, direction: -1 | 1) {
    const next = [...clips];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setClips(next);
  }

  function remove(id: string) {
    const clip = clips.find(item => item.id === id);
    if (clip) URL.revokeObjectURL(clip.url);
    const next = clips.filter(item => item.id !== id);
    setClips(next);
    if (selectedId === id) setSelectedId(next[0]?.id ?? null);
  }

  return (
    <section className="panel video-clip-panel">
      <div className="voice-header">
        <div><span className="step-tag">VİDEO KLİPLERİ</span><h2>Kısa videoları düzenle ve sırala</h2><p>Cihazından birden fazla kısa video yükle, önizle, kesim başlangıç ve bitişlerini belirle, sıralarını değiştir.</p></div>
        <button className="secondary-button" onClick={() => inputRef.current?.click()}><Plus size={15}/> Video ekle</button>
      </div>
      <input ref={inputRef} className="hidden-input" type="file" accept="video/*" multiple onChange={event => { if (event.target.files) addFiles(event.target.files); event.currentTarget.value = ""; }}/>
      {clips.length > 0 ? <>
        <div className="video-clip-list">{clips.map((clip, index) => <div className={"video-clip-row " + (selected?.id === clip.id ? "selected" : "")} key={clip.id}>
          <button className="video-clip-select" onClick={() => setSelectedId(clip.id)}><Film size={16}/><span><strong>{clip.file.name}</strong><small>{clip.duration ? clip.duration.toFixed(1) + " sn" : (clip.file.size / 1024 / 1024).toFixed(1) + " MB"}</small></span></button>
          <div className="video-clip-actions"><button className="icon-button" title="Yukarı taşı" onClick={() => move(index, -1)}><ArrowUp size={14}/></button><button className="icon-button" title="Aşağı taşı" onClick={() => move(index, 1)}><ArrowDown size={14}/></button><button className="icon-button" title="Klibi kaldır" onClick={() => remove(clip.id)}><Trash2 size={14}/></button></div>
        </div>)}</div>
        {selected && <div className="video-clip-editor">
          <video className="video-clip-preview" src={selected.url} controls playsInline preload="metadata" onLoadedMetadata={event => { const duration = Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0; setClips(current => current.map(clip => clip.id === selected.id ? { ...clip, duration, trimEnd: clip.trimEnd === 0 ? duration : Math.min(clip.trimEnd, duration) } : clip)); }}/>
          <div className="video-trim-grid">
            <label>BAŞLANGIÇ · {selected.trimStart.toFixed(1)} sn<input type="range" min="0" max={Math.max(0.1, selected.duration)} step="0.1" value={Math.min(selected.trimStart, selected.duration || 0)} onChange={event => updateSelected({ trimStart: Math.min(Number(event.target.value), selected.trimEnd || selected.duration) })}/></label>
            <label>BİTİŞ · {(selected.trimEnd || selected.duration).toFixed(1)} sn<input type="range" min="0" max={Math.max(0.1, selected.duration)} step="0.1" value={Math.min(selected.trimEnd || selected.duration, selected.duration || 0)} onChange={event => updateSelected({ trimEnd: Math.max(Number(event.target.value), selected.trimStart) })}/></label>
          </div>
          <p className="audio-hint"><Scissors size={13}/> Seçili klip: {Math.max(0, (selected.trimEnd || selected.duration) - selected.trimStart).toFixed(1)} saniye. Toplam video klip süresi: {total.toFixed(1)} saniye.</p>
        </div>}
        <p className="video-clip-notice">Klip yükleme, önizleme, sıralama ve kesim noktası seçimi hazır. Bu aşamadaki video klipleri henüz MP4 dışa aktarma zaman çizelgesine bağlanmadı.</p>
      </> : <button className="audio-dropzone" onClick={() => inputRef.current?.click()}><Film size={22}/><strong>Kısa videolarını yükle</strong><span>Birden fazla video seçebilirsin · MP4 önerilir</span></button>}
    </section>
  );
}
