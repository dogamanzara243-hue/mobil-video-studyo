"use client";

import { useEffect, useState } from "react";
import { AudioLines, Cloud, LoaderCircle, Volume2 } from "lucide-react";
import { Client } from "@gradio/client";

type Voice = { id: string; ad: string };
type Props = {
  text: string;
  onTextChange: (value: string) => void;
  onAudioGenerated: (file: File) => void;
  rate: number;
};

export default function VoiceoverStudio({ text, onTextChange, onAudioGenerated, rate }: Props) {
  const [apiUrl, setApiUrl] = useState("");
  const [voices, setVoices] = useState<Voice[]>([
    { id: "tr-TR-AhmetNeural", ad: "Ahmet · Türkçe erkek" },
    { id: "tr-TR-EmelNeural", ad: "Emel · Türkçe kadın" },
  ]);
  const [voice, setVoice] = useState("tr-TR-AhmetNeural");
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [audioUrl, setAudioUrl] = useState("");

  useEffect(() => {
    setApiUrl(localStorage.getItem("mobil_video_gradio_url") || "");
  }, []);

  async function connectAndLoadVoices() {
    const base = apiUrl.trim().replace(/\/+$/, "");
    if (!base) { setStatus("Önce Colab Gradio bağlantısını gir."); return; }
    setBusy(true); setStatus("Ses listesi yükleniyor…");
    try {
      const client = await Client.connect(base);
      const result = await client.predict("/sesleri_getir", {}) as { data?: unknown[] };
      const items = result.data?.[0];
      if (Array.isArray(items) && items.length) {
        setVoices(items as Voice[]);
        if (!(items as Voice[]).some(item => item.id === voice)) setVoice((items as Voice[])[0].id);
        setStatus((items as Voice[]).length + " ses yüklendi.");
      } else setStatus("Sunucudan ses listesi alınamadı.");
      localStorage.setItem("mobil_video_gradio_url", base);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Ses listesi yüklenemedi.");
    } finally { setBusy(false); }
  }

  async function generate() {
    const base = apiUrl.trim().replace(/\/+$/, "");
    if (!base) { setStatus("Ses üretmek için Colab Gradio bağlantısını gir."); return; }
    if (!text.trim()) { setStatus("Önce seslendirilecek metni yaz."); return; }
    setBusy(true); setStatus("Yapay zekâ seslendirmesi hazırlanıyor…");
    try {
      const client = await Client.connect(base);
      const percent = Math.round((rate - 1) * 100);
      const rateText = percent >= 0 ? `+${percent}%` : `${percent}%`;
      const result = await client.predict("/ses_uret", { metin: text.trim(), ses: voice, hiz: rateText }) as { data?: unknown[] };
      const output = result.data?.[0] as { url?: string; path?: string } | string | undefined;
      const url = typeof output === "string" ? output : output?.url;
      if (!url) throw new Error("Sunucu ses dosyası bağlantısı döndürmedi.");
      const response = await fetch(url);
      if (!response.ok) throw new Error("Üretilen ses indirilemedi.");
      const blob = await response.blob();
      const file = new File([blob], "yapay-zeka-seslendirme.mp3", { type: blob.type || "audio/mpeg" });
      const localUrl = URL.createObjectURL(file);
      setAudioUrl(old => { if (old) URL.revokeObjectURL(old); return localUrl; });
      onAudioGenerated(file);
      setStatus("Ses oluşturuldu ve video projesinin ses kanalına eklendi.");
      localStorage.setItem("mobil_video_gradio_url", base);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Ses üretimi başarısız oldu.");
    } finally { setBusy(false); }
  }

  const visibleVoices = voices.filter(item => `${item.ad} ${item.id}`.toLocaleLowerCase("tr-TR").includes(filter.toLocaleLowerCase("tr-TR")));

  return (
    <section className="voice-panel panel">
      <div className="voice-header"><div><span className="step-tag">ADIM 02</span><h2>Yapay zekâ seslendirme stüdyosu</h2><p>Metnini 300’den fazla çevrim içi ses seçeneğiyle MP3’e dönüştür ve doğrudan video zaman çizelgesine aktar.</p></div><span className="voice-chip"><Cloud size={14}/> GRADIO TTS</span></div>
      <label className="voice-label" htmlFor="voice-gradio-url">COLAB GRADIO API ADRESİ</label>
      <div className="voice-connect-row"><input id="voice-gradio-url" className="voice-url-input" type="url" value={apiUrl} onChange={event => setApiUrl(event.target.value)} placeholder="https://xxxx.gradio.live"/><button className="secondary-button" onClick={connectAndLoadVoices} disabled={busy}><Cloud size={14}/> Sesleri yükle</button></div>
      <p className="voice-api-hint">Seslendirme motorunu çalıştırdıktan sonra Colab’ın verdiği gradio.live adresini buraya yapıştır. Bağlantı bu tarayıcıda saklanır.</p>
      <label className="voice-label" htmlFor="voice-text">SESLENDİRİLECEK METİN</label>
      <textarea id="voice-text" className="voice-textarea" value={text} onChange={event => onTextChange(event.target.value)} placeholder="Videonda duyulmasını istediğin metni buraya yaz..."/>
      <div className="voice-settings">
        <div className="voice-field"><label>SES ARA · {voices.length} SES</label><input className="voice-filter-input" value={filter} onChange={event => setFilter(event.target.value)} placeholder="Türkçe, kadın, Ahmet…"/></div>
        <div className="voice-field"><label>SESLENDİRMEN</label><select value={voice} onChange={event => setVoice(event.target.value)}>{visibleVoices.map(item => <option key={item.id} value={item.id}>{item.ad}</option>)}</select></div>
        <div className="voice-field"><label>KONUŞMA HIZI · {rate.toFixed(1)}×</label><div className="voice-rate-display">Mevcut hız ayarı: {Math.round(rate * 100)}%</div></div>
      </div>
      <div className="voice-actions"><button className="primary-button" onClick={generate} disabled={busy}>{busy ? <LoaderCircle size={16} className="export-spinner"/> : <AudioLines size={16}/>} {busy ? "Ses oluşturuluyor…" : "MP3 seslendirme oluştur"}</button><span className="voice-note">Üretilen MP3 otomatik olarak aşağıdaki ses kanalına eklenir.</span></div>
      {status && <p className="voice-api-status" role="status">{status}</p>}
      {audioUrl && <div className="voice-generated-preview"><div><Volume2 size={15}/> Son oluşturulan ses</div><audio controls src={audioUrl}/><a href={audioUrl} download="yapay-zeka-seslendirme.mp3">MP3 dosyasını indir</a></div>}
    </section>
  );
}
