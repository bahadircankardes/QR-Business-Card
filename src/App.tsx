import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import "./App.css";

type Form = {
  firstName: string;
  lastName: string;
  title: string;
  phone: string;
  countryCode: string;
  email: string;
  company: string;
  address: string;
};

type CountryOption = { label: string; code: string };

const COUNTRY_OPTIONS: CountryOption[] = [
  { label: "TR (+90)", code: "90" },

  { label: "US/CA (+1)", code: "1" },
  { label: "UK (+44)", code: "44" },

  { label: "DE (+49)", code: "49" },
  { label: "FR (+33)", code: "33" },
  { label: "IT (+39)", code: "39" },
  { label: "ES (+34)", code: "34" },
  { label: "NL (+31)", code: "31" },
  { label: "BE (+32)", code: "32" },
  { label: "CH (+41)", code: "41" },
  { label: "AT (+43)", code: "43" },
  { label: "SE (+46)", code: "46" },
  { label: "NO (+47)", code: "47" },
  { label: "DK (+45)", code: "45" },
  { label: "GR (+30)", code: "30" },

  { label: "AE (+971)", code: "971" },
  { label: "SA (+966)", code: "966" },
  { label: "QA (+974)", code: "974" },

  { label: "AU (+61)", code: "61" },
  { label: "NZ (+64)", code: "64" },
];

const esc = (s: string) =>
  s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");

// URL-safe base64 (base64url) — WhatsApp link algısı için daha iyi
const toBase64Url = (b64: string) =>
  b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");

const fromBase64Url = (b64url: string) => {
  let b64 = b64url.replace(/-/g, "+").replace(/_/g, "/");
  const pad = b64.length % 4;
  if (pad) b64 += "=".repeat(4 - pad);
  return b64;
};

// Unicode-safe: encodeURIComponent ile UTF-8’e çevirip base64 alıyoruz
const encodeVcfToParam = (text: string) => {
  const b64 = btoa(encodeURIComponent(text));
  return toBase64Url(b64);
};

const decodeVcfFromParam = (param: string) => {
  // Yeni (base64url) formatı dene
  try {
    return decodeURIComponent(atob(fromBase64Url(param)));
  } catch {
    // Eski linkler için geriye dönük uyum (percent-encoded base64)
    return decodeURIComponent(atob(param));
  }
};
const digitsOnly = (s: string) => (s || "").replace(/[^\d]/g, "");

function normalizePhoneForVCard(rawPhone: string, countryCode: string) {
  const trimmed = (rawPhone || "").trim();
  if (!trimmed) return "";

  // Kullanıcı numarayı zaten + ile girdiyse aynen uluslararası kabul et
  if (trimmed.startsWith("+")) {
    const plusDigits = "+" + digitsOnly(trimmed);
    return plusDigits === "+" ? "" : plusDigits;
  }

  let d = digitsOnly(trimmed);
  if (!d) return "";

  // Yerel numarada baştaki 0'ın uluslararası formatta atıldığı ülkeler
const countriesWithTrunkZero = [
  "90",  // TR
  "44",  // UK
  "49",  // DE
  "33",  // FR
  "31",  // NL
  "32",  // BE
  "41",  // CH
  "43",  // AT
  "46",  // SE
  "971", // AE
  "966", // SA
  "61",  // AU
  "64",  // NZ
];

  if (countriesWithTrunkZero.includes(countryCode) && d.startsWith("0")) {
    d = d.slice(1);
  }

  return `+${countryCode}${d}`;
}

function toVCard(f: Form) {
  const fn = `${f.firstName} ${f.lastName}`.trim();
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${esc(f.lastName)};${esc(f.firstName)};;;`,
    `FN:${esc(fn)}`,
  ];

  if (f.title) lines.push(`TITLE:${esc(f.title)}`);
  if (f.company) lines.push(`ORG:${esc(f.company)}`);

  const tel = normalizePhoneForVCard(f.phone, f.countryCode);
  if (tel) lines.push(`TEL;TYPE=CELL:${esc(tel)}`);

  if (f.email) lines.push(`EMAIL;TYPE=INTERNET:${esc(f.email)}`);
  if (f.address) lines.push(`ADR;TYPE=WORK:;;${esc(f.address)};;;;`);

  lines.push("END:VCARD");
  return lines.join("\r\n");
}

export default function App() {
  const [form, setForm] = useState<Form>({
    firstName: "",
    lastName: "",
    title: "",
    phone: "",
    countryCode: "90",
    email: "",
    company: "",
    address: "",
  });

  const [toast, setToast] = useState("");
  const [qrReady, setQrReady] = useState(false);
  const [shareLink, setShareLink] = useState("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const qrBoxRef = useRef<HTMLDivElement | null>(null);

  const urlParams = useMemo(() => new URLSearchParams(window.location.search), []);
  const vParam = urlParams.get("v");
  const isLinkMode = !!vParam;

  const decodedFromLink = useMemo(() => {
    if (!vParam) return { vcf: null as string | null, error: "" };
    try {
      return { vcf: decodeVcfFromParam(vParam), error: "" };
    } catch {
      return { vcf: null, error: "Linkteki kartvizit verisi okunamadı." };
    }
  }, [vParam]);

  const vcfFromForm = useMemo(() => toVCard(form), [form]);
  const vcfText = useMemo(() => decodedFromLink.vcf ?? vcfFromForm, [decodedFromLink.vcf, vcfFromForm]);

  const isFormValid = useMemo(() => {
    if (isLinkMode) return !!decodedFromLink.vcf;
    const hasName = (form.firstName.trim() + form.lastName.trim()).length > 0;

    const phoneOk =
      form.phone.trim().length > 0 &&
      normalizePhoneForVCard(form.phone, form.countryCode).trim().length > 0;

    const hasContact = phoneOk || form.email.trim().length > 0;
    return hasName && hasContact;
  }, [form, isLinkMode, decodedFromLink.vcf]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2200);
  };

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, c.width, c.height);
  };

  const getQrSizePx = () => {
    const boxW = qrBoxRef.current?.clientWidth ?? 360;
    return Math.floor(Math.min(360, Math.max(220, boxW - 24)));
  };

  const drawQr = async () => {
    const c = canvasRef.current;
    if (!c) return;

    if (!vcfText.trim()) {
      clearCanvas();
      setQrReady(false);
      return;
    }

    const size = getQrSizePx();
    c.width = size;
    c.height = size;

    try {
      await QRCode.toCanvas(c, vcfText, {
        errorCorrectionLevel: "M",
        margin: 2,
        width: size,
      });
      setQrReady(true);
      showToast("QR oluşturuldu ✅");
    } catch (e) {
      console.error(e);
      alert("QR üretilemedi.");
    }
  };

  useEffect(() => {
    if (isLinkMode && decodedFromLink.vcf) {
      drawQr();
      setQrReady(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLinkMode, decodedFromLink.vcf]);

  useEffect(() => {
    const onResize = () => {
      if (qrReady) drawQr();
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qrReady, vcfText]);

  useEffect(() => {
    if (isLinkMode) return;
    setQrReady(false);
    setShareLink("");
    clearCanvas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    form.firstName,
    form.lastName,
    form.title,
    form.phone,
    form.countryCode,
    form.email,
    form.company,
    form.address,
  ]);

  const onChange =
    (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((p) => ({ ...p, [k]: e.target.value }));

  const onCountryChange = (e: React.ChangeEvent<HTMLSelectElement>) =>
    setForm((p) => ({ ...p, countryCode: e.target.value }));

  const downloadPng = () => {
    const c = canvasRef.current;
    if (!c) return;
    const url = c.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = "qr-kartvizit.png";
    a.click();
    showToast("QR PNG indirildi ✅");
  };

  const copyTextSmart = async (text: string) => {
  // 1) Modern clipboard (HTTPS + user gesture ile iOS'ta çalışır)
  try {
    await navigator.clipboard.writeText(text);
    showToast("Link kopyalandı ✅");
    return true;
  } catch {
    // 2) iOS/Safari fallback: textarea + execCommand
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "true");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      ta.style.top = "0";
      document.body.appendChild(ta);

      ta.focus();
      ta.select();
      ta.setSelectionRange(0, ta.value.length); // iOS için

      const ok = document.execCommand("copy");
      document.body.removeChild(ta);

      if (ok) {
        showToast("Link kopyalandı ✅");
        return true;
      }
    } catch {
      // ignore
    }

    showToast("Kopyalanamadı ❌");
    return false;
  }
};

const makeLink = () => {
  // ✅ Link için: adresi çıkar (QR/VCF tam kalsın)
  const vcfForLink = toVCard({ ...form, address: "" });

  const v = encodeVcfToParam(vcfForLink);
  const url = `${window.location.origin}${window.location.pathname}?v=${v}`;

  setShareLink(url);
  showToast("Paylaşım linki oluşturuldu (adres dahil değil) ✅");
};

  const openVcfPreview = () => {
    if (!vcfText.trim()) return;
    const blob = new Blob([vcfText], { type: "text/vcard;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const resetAll = () => {
    if (isLinkMode) return; // link ekranında temizle yok
    setForm({
      firstName: "",
      lastName: "",
      title: "",
      phone: "",
      countryCode: "90",
      email: "",
      company: "",
      address: "",
    });
    setShareLink("");
    setQrReady(false);
    clearCanvas();
    showToast("Temizlendi ✅");
  };

  const canGenerate = !isLinkMode && isFormValid;
  const canUseOutputs = isLinkMode ? !!decodedFromLink.vcf : qrReady;

  return (
    <div className="qr-page">
      <div className="qr-card">
        <div className="qr-header">
          <h1>QR Kartvizit</h1>
          {!isLinkMode ? (
            <p className="qr-sub">
              1) Formu doldur → <b>QR Oluştur</b>
              <br />
              2) Başkası QR’ı okutup seni rehbere kaydedebilir
              <br />
              3) Uzaktan: <b>Paylaşım Linki Oluştur</b> → linki WhatsApp/Mail ile gönder
            </p>
          ) : (
            <p className="qr-sub">
              Adımlar: <b>Kartviziti Aç</b> → İzin ver → <b>Kaydet</b>
            </p>
          )}
        </div>

        {decodedFromLink.error && <div className="qr-error">{decodedFromLink.error}</div>}

        {!isLinkMode ? (
          <>
            <div className="qr-form">
              <input className="qr-input" placeholder="Ad" value={form.firstName} onChange={onChange("firstName")} />
              <input className="qr-input" placeholder="Soyad" value={form.lastName} onChange={onChange("lastName")} />
              <input className="qr-input" placeholder="Ünvan" value={form.title} onChange={onChange("title")} />

              <div style={{ display: "grid", gridTemplateColumns: "140px 1fr", gap: 10 }}>
                <select className="qr-input" value={form.countryCode} onChange={onCountryChange} aria-label="Ülke kodu">
                  {COUNTRY_OPTIONS.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>

                {/* ✅ Placeholder */}
                <input
                  className="qr-input"
                  placeholder="Telefon numarası"
                  value={form.phone}
                  onChange={onChange("phone")}
                  inputMode="tel"
                />
              </div>

              <input className="qr-input" placeholder="E-posta" value={form.email} onChange={onChange("email")} />
              <input className="qr-input" placeholder="Şirket" value={form.company} onChange={onChange("company")} />
              <input className="qr-input" placeholder="Adres" value={form.address} onChange={onChange("address")} />
            </div>

            <div className="qr-actions">
              <button className="qr-btn" onClick={drawQr} disabled={!canGenerate}>
                QR Oluştur
              </button>

              <button className="qr-btn" onClick={downloadPng} disabled={!canUseOutputs}>
                QR’ı İndir (PNG)
              </button>

              <button className="qr-btn" onClick={makeLink} disabled={!canUseOutputs}>
                Paylaşım Linki Oluştur
              </button>

              {/* ✅ Temizle kırmızı kalsın */}
              <button className="qr-btn danger" onClick={resetAll}>
                Temizle
              </button>
            </div>

{shareLink && (
  <div className="section">
    <div className="section-title">Paylaşım Linki</div>

    <div className="link-box">
      <div className="link-hint">Tek dokunuşla kopyalayabilirsin</div>

      <div
        className="link-value"
        role="button"
        tabIndex={0}
        onClick={() => copyTextSmart(shareLink)}
        onKeyDown={(e) => e.key === "Enter" && copyTextSmart(shareLink)}
        title="Dokun: Kopyala"
        style={{ cursor: "pointer" }}
      >
        {shareLink}
      </div>

      <div style={{ display: "flex", justifyContent: "center", marginTop: 10 }}>
        <button className="qr-btn" onClick={() => copyTextSmart(shareLink)}>
          Kopyala
        </button>
      </div>
    </div>
  </div>
)}
          </>
        ) : (
          <div className="qr-actions" style={{ marginTop: 14 }}>
            {/* ✅ Sadece gerekli tek buton */}
            <button className="qr-btn" onClick={openVcfPreview} disabled={!canUseOutputs}>
              Kartviziti Aç (Kişiye Ekle)
            </button>
          </div>
        )}

        {toast && <div className="qr-toast">{toast}</div>}

        <div className="section" style={{ marginTop: 14 }}>
          <div className="section-title">QR Kartvizit</div>
          <div className="qr-box" ref={qrBoxRef}>
            <canvas className="qr-canvas" ref={canvasRef} style={{ display: canUseOutputs ? "block" : "none" }} />
            {!canUseOutputs && (
              <div className="qr-note center">
                QR henüz oluşturulmadı. Formu doldurup <b>QR Oluştur</b>’a bas.
              </div>
            )}
          </div>
        </div>

        <p className="qr-note">
          Not: Paylaşım linki (2A) bilgileri link içinde taşır. Linki alan kişi kartvizit verisini görebilir ve
          başkasına iletebilir.
        </p>
      </div>
    </div>
  );
}