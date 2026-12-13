"use client";

import { useMemo, useRef, useState } from "react";
import {
  AudioLines, Check, ChevronDown, Clapperboard, Clock3, Crop, Download,
  Film, ImagePlus, Layers3, Music2, Play, Plus, RotateCw, Settings2,
  Smartphone, Sparkles, Trash2, Upload, Volume2, WandSparkles, X
} from "lucide-react";

type ImageItem = {
  id: string;
  file: File;
  url: string;
  duration: number;
  fit: "cover" | "contain";
};

const steps = [
  { id: "images", number: "01", title: "Görseller", detail: "Yükle ve düzenle", icon: ImagePlus },
  { id: "audio", number: "02", title: "Seslendirme", detail: "Metni sese dönüştür", icon: AudioLines },
  { id: "editor", number: "03", title: "Video montajı", detail: "Birleştir ve altyazı ekle", icon: Clapperboard },
  { id: "export", number: "04", title: "Dışa aktar", detail: "Videonu kaydet", icon: Download }
] as const;

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<ImageItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [format, setFormat] = useState<"9:16" | "16:9" | "1:1">("9:16");
  const [projectName, setProjectName] = useState("İlk video projem");
  const [notice, setNotice] = useState("");
  const [dragging, setDragging] = useState(false);

  const selected = images.find((image) => image.id === selectedId) ?? images[0] ?? null;
  const totalDuration = useMemo(() => images.reduce((sum, image) => sum + image.duration, 0), [images]);

  function addFiles(fileList: FileList | File[]) {
    const valid = Array.from(fileList).filter((file) => file.type.startsWith("image/"));
    if (!valid.length) {
      setNotice("Lütfen JPG, PNG veya WebP görsel dosyası seç.");
      return;
    }
    const added = valid.map((file) => ({
      id: crypto.randomUUID(),
      file,
      url: URL.createObjectURL(file),
      duration: 4,
      fit: "cover" as const
    }));
    setImages((current) => [...current, ...added]);
    setSelectedId(added[0].id);
    setNotice(valid.length + " görsel eklendi.");
  }

  function updateSelected(patch: Partial<ImageItem>) {
    if (!selected) return;
    setImages((current) => current.map((item) => item.id === selected.id ? { ...item, ...patch } : item));
  }

  function removeSelected() {
    if (!selected) return;
    URL.revokeObjectURL(selected.url);
    const remaining = images.filter((item) => item.id !== selected.id);
    setImages(remaining);
    setSelectedId(remaining[0]?.id ?? null);
  }

  function moveImage(index: number, direction: -1 | 1) {
    const next = [...images];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setImages(next);
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" aria-label="Mobil Video Stüdyosu ana sayfa">
          <span className="brand-mark"><Clapperboard size={21} /></span>
          <span><strong>video<span className="brand-accent">stüdyo</span></strong><small>CREATIVE WORKSPACE</small></span>
        </a>

        <div className="side-label">ÇALIŞMA ALANI</div>
        <button className="nav-item active"><Layers3 size={18} /> Stüdyom <span className="nav-dot" /></button>
        <button className="nav-item" onClick={() => setNotice("Projeler bölümü sonraki geliştirme aşamasında.")}><Film size={18} /> Projeler</button>
        <button className="nav-item" onClick={() => setNotice("Ses kütüphanesi sonraki geliştirme aşamasında.")}><Music2 size={18} /> Ses kütüphanesi</button>

        <div className="side-label workflow-label">ÜRETİM SIRASI</div>
        <div className="workflow-list">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return <div className={index === 0 ? "workflow-step current" : "workflow-step"} key={step.id}>
              <span className="workflow-number">{step.number}</span>
              <span className="workflow-icon"><Icon size={17} /></span>
              <span className="workflow-copy"><strong>{step.title}</strong><small>{step.detail}</small></span>
              {index === 0 && <span className="mini-check"><Check size={12} /></span>}
            </div>;
          })}
        </div>

        <div className="sidebar-bottom">
          <div className="help-card"><Sparkles size={18} /><strong>Fikirden videoya</strong><p>Tüm üretim adımların tek bir çalışma alanında.</p></div>
          <div className="profile-row"><div className="avatar">V</div><span><strong>Çalışma alanım</strong><small>Yerel proje</small></span><Settings2 size={17} /></div>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Stüdyom</span><span className="crumb-separator">/</span><strong>Yeni proje</strong></div>
          <div className="top-actions"><span className="save-status"><span /> Tarayıcı oturumu</span><button className="avatar small-avatar">V</button></div>
        </header>

        <div className="content">
          <section className="welcome-row">
            <div><div className="eyebrow"><Sparkles size={14} /> ÜRETİM ALANIN</div><h1>Hayalindeki videoyu <span>oluştur.</span></h1><p>Önce görsellerini ekle. Sonra sesini hazırla ve hepsini tek bir videoda birleştir.</p></div>
            <div className="project-pill"><span className="live-dot" /> YENİ PROJE</div>
          </section>

          <section className="project-bar">
            <div className="project-title"><span className="project-icon"><Clapperboard size={18} /></span><div><label>PROJE ADI</label><input value={projectName} onChange={(event) => setProjectName(event.target.value)} aria-label="Proje adı" /></div></div>
            <div className="project-meta"><span><ImagePlus size={15} /> {images.length} görsel</span><i /><span><Clock3 size={15} /> {totalDuration} sn</span></div>
          </section>

          <div className="section-heading"><div><span className="step-tag">ADIM 01</span><h2>Görsel stüdyosu</h2><p>Fotoğraflarını yükle, düzenle ve video sırasını belirle.</p></div><button className="primary-button" onClick={() => inputRef.current?.click()}><Plus size={17} /> Görsel ekle</button></div>

          <input ref={inputRef} className="hidden-input" type="file" accept="image/*" multiple onChange={(event) => { if (event.target.files) addFiles(event.target.files); event.currentTarget.value = ""; }} />

          <div className="studio-grid">
            <section className="panel upload-panel">
              <div className="panel-heading"><div><Upload size={17} /><strong>Görsel yükleme</strong></div><span className="muted-label">ÇOKLU YÜKLEME</span></div>
              <button className={dragging ? "dropzone dragging" : "dropzone"} onClick={() => inputRef.current?.click()} onDragOver={(event) => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(event) => { event.preventDefault(); setDragging(false); addFiles(event.dataTransfer.files); }}>
                <span className="upload-icon"><ImagePlus size={25} /></span><strong>Görsellerini buraya bırak</strong><span>veya cihazından seçmek için tıkla</span><span className="format-hint">JPG, PNG, WEBP · Çoklu seçim desteklenir</span>
              </button>
              <div className="asset-heading"><strong>Yüklenen görseller</strong><span>{images.length} / ∞</span></div>
              {images.length ? <div className="asset-list">{images.map((image, index) => <button key={image.id} className={selected?.id === image.id ? "asset-row selected" : "asset-row"} onClick={() => setSelectedId(image.id)}>
                <img src={image.url} alt={image.file.name} /><span className="asset-index">{String(index + 1).padStart(2, "0")}</span><span className="asset-name">{image.file.name}</span><span className="asset-time">{image.duration} sn</span><span className="asset-more"><ChevronDown size={14} /></span>
              </button>)}</div> : <div className="empty-assets"><ImagePlus size={19} /><span>Henüz görsel eklenmedi.</span></div>}
            </section>

            <section className="panel preview-panel">
              <div className="panel-heading"><div><Smartphone size={17} /><strong>Görsel önizleme</strong></div><span className="preview-live"><span /> CANLI ÖNİZLEME</span></div>
              <div className="preview-stage">
                {selected ? <div className={"preview-frame ratio-" + format.replace(":", "-")}><img src={selected.url} alt="Seçili görsel önizlemesi" style={{ objectFit: selected.fit }} /></div> : <div className={"preview-frame ratio-" + format.replace(":", "-") + " preview-empty"}><ImagePlus size={30} /><span>Görselin burada görünecek</span></div>}
                <div className="preview-caption"><span>{selected ? selected.file.name : "Henüz görsel seçilmedi"}</span><span>{format}</span></div>
              </div>
              <div className="format-selector"><span>VİDEO BOYUTU</span>{(["9:16", "16:9", "1:1"] as const).map((item) => <button key={item} className={format === item ? "format-option chosen" : "format-option"} onClick={() => setFormat(item)}>{item === "9:16" ? <Smartphone size={14} /> : item === "16:9" ? <Film size={14} /> : <span className="square-icon" />} {item}</button>)}</div>
            </section>
          </div>

          <section className="panel edit-panel">
            <div className="panel-heading"><div><Crop size={17} /><strong>Görsel düzenleme</strong></div><span className="muted-label">SEÇİLİ GÖRSEL</span></div>
            {selected ? <div className="edit-controls">
              <div className="edit-file"><img src={selected.url} alt="" /><span><strong>{selected.file.name}</strong><small>{(selected.file.size / 1024 / 1024).toFixed(2)} MB</small></span></div>
              <div className="control-group"><label><Clock3 size={14} /> GÖSTERİM SÜRESİ</label><div className="duration-control"><button onClick={() => updateSelected({ duration: Math.max(1, selected.duration - 1) })}>−</button><strong>{selected.duration} <small>sn</small></strong><button onClick={() => updateSelected({ duration: Math.min(60, selected.duration + 1) })}>+</button></div></div>
              <div className="control-group"><label><Crop size={14} /> GÖRSEL YERLEŞİMİ</label><select value={selected.fit} onChange={(event) => updateSelected({ fit: event.target.value as "cover" | "contain" })}><option value="cover">Alanı doldur</option><option value="contain">Görselin tamamı</option></select></div>
              <div className="edit-actions"><button className="icon-button" title="Görseli kaldır" onClick={removeSelected}><Trash2 size={16} /></button><button className="icon-button" title="Dosya seç" onClick={() => inputRef.current?.click()}><RotateCw size={16} /></button></div>
            </div> : <div className="edit-empty">Düzenleme seçeneklerini görmek için bir görsel yükle ve seç.</div>}
          </section>

          <section className="next-step-card">
            <div className="next-icon"><Volume2 size={22} /></div><div className="next-copy"><span>SONRAKİ ADIM</span><strong>Seslendirme stüdyosunu hazırla</strong><p>Metnini yaz, ses karakterini ve konuşma hızını belirle.</p></div><button className="secondary-button" onClick={() => setNotice("Seslendirme modülü 2. geliştirme aşamasında eklenecek.")}>Ses modülüne geç <ChevronDown size={16} className="rotate-left" /></button>
          </section>

          <footer className="footer-note"><span><WandSparkles size={14} /> Her şey sırayla, tek stüdyoda.</span><span>Mobil Video Stüdyosu · v0.1</span></footer>
        </div>
      </section>

      {notice && <div className="toast" role="status"><Check size={16} />{notice}<button onClick={() => setNotice("")} aria-label="Bildirimi kapat"><X size={15} /></button></div>}
    </main>
  );
}
