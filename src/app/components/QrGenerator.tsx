"use client";

import { useState, useEffect, useRef, useCallback } from "react";

type TabType = "url" | "text" | "wifi" | "vcard";
type ExportFormat = "png" | "svg";

interface WifiData {
  ssid: string;
  password: string;
  encryption: "WPA" | "WEP" | "nopass";
  hidden: boolean;
}

interface VCardData {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  organization: string;
  title: string;
  url: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type QRCodeLib = any;

const TABS: { key: TabType; label: string; icon: string }[] = [
  { key: "url", label: "URL", icon: "🔗" },
  { key: "text", label: "Text", icon: "📝" },
  { key: "wifi", label: "WiFi", icon: "📶" },
  { key: "vcard", label: "vCard", icon: "👤" },
];

function getQRLib(): Promise<QRCodeLib> {
  return import("qrcode").then((m) => m.default || m);
}

export default function QrGenerator() {
  const [activeTab, setActiveTab] = useState<TabType>("url");
  const [urlInput, setUrlInput] = useState("https://");
  const [textInput, setTextInput] = useState("");
  const [wifiData, setWifiData] = useState<WifiData>({
    ssid: "",
    password: "",
    encryption: "WPA",
    hidden: false,
  });
  const [vcardData, setVcardData] = useState<VCardData>({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    organization: "",
    title: "",
    url: "",
  });

  const [fgColor, setFgColor] = useState("#6366f1");
  const [bgColor, setBgColor] = useState("#ffffff");
  const [frameText, setFrameText] = useState("");
  const [qrSize] = useState(280);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [svgString, setSvgString] = useState("");
  const [hasContent, setHasContent] = useState(false);

  const getQrContent = useCallback((): string => {
    switch (activeTab) {
      case "url":
        return urlInput.trim();
      case "text":
        return textInput.trim();
      case "wifi": {
        if (!wifiData.ssid) return "";
        const hidden = wifiData.hidden ? "H:true" : "";
        return `WIFI:T:${wifiData.encryption};S:${wifiData.ssid};P:${wifiData.password};${hidden};`;
      }
      case "vcard": {
        if (!vcardData.firstName && !vcardData.lastName) return "";
        const lines = [
          "BEGIN:VCARD",
          "VERSION:3.0",
          `N:${vcardData.lastName};${vcardData.firstName};;;`,
          `FN:${vcardData.firstName} ${vcardData.lastName}`.trim(),
        ];
        if (vcardData.phone) lines.push(`TEL:${vcardData.phone}`);
        if (vcardData.email) lines.push(`EMAIL:${vcardData.email}`);
        if (vcardData.organization) lines.push(`ORG:${vcardData.organization}`);
        if (vcardData.title) lines.push(`TITLE:${vcardData.title}`);
        if (vcardData.url) lines.push(`URL:${vcardData.url}`);
        lines.push("END:VCARD");
        return lines.join("\n");
      }
      default:
        return "";
    }
  }, [activeTab, urlInput, textInput, wifiData, vcardData]);

  useEffect(() => {
    const content = getQrContent();
    const valid = content.length > 0 && content !== "https://";
    setHasContent(valid);

    if (!valid) {
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }
      }
      setSvgString("");
      return;
    }

    const opts = {
      width: qrSize,
      margin: 2,
      color: { dark: fgColor, light: bgColor },
      errorCorrectionLevel: "M" as const,
    };

    getQRLib().then((QRCode) => {
      if (canvasRef.current) {
        QRCode.toCanvas(canvasRef.current, content, opts).catch(console.error);
      }

      QRCode.toString(content, {
        type: "svg",
        ...opts,
      }).then(setSvgString).catch(console.error);
    }).catch(console.error);
  }, [getQrContent, fgColor, bgColor, qrSize]);

  const handleExport = async (format: ExportFormat) => {
    const content = getQrContent();
    if (!content || content === "https://") return;

    const QRCode = await getQRLib();

    if (format === "svg") {
      let exportSvg = svgString;
      if (frameText) {
        exportSvg = svgString.replace(
          "</svg>",
          `<text x="50%" y="98%" text-anchor="middle" font-family="Arial, sans-serif" font-size="14" font-weight="bold" fill="${fgColor}">${frameText}</text></svg>`
        );
      }
      const blob = new Blob([exportSvg], { type: "image/svg+xml" });
      downloadBlob(blob, "qrcode.svg");
      return;
    }

    const exportCanvas = document.createElement("canvas");
    const padding = 40;
    const frameHeight = frameText ? 40 : 0;
    const totalWidth = qrSize + padding * 2;
    const totalHeight = qrSize + padding * 2 + frameHeight;
    exportCanvas.width = totalWidth;
    exportCanvas.height = totalHeight;

    const ctx = exportCanvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(0, 0, totalWidth, totalHeight, 16);
    ctx.fill();

    await QRCode.toCanvas(exportCanvas, content, {
      width: qrSize,
      margin: 2,
      color: { dark: fgColor, light: bgColor },
      errorCorrectionLevel: "M",
    });

    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = totalWidth;
    tempCanvas.height = totalHeight;
    const tempCtx = tempCanvas.getContext("2d");
    if (!tempCtx) return;

    tempCtx.fillStyle = bgColor;
    tempCtx.beginPath();
    tempCtx.roundRect(0, 0, totalWidth, totalHeight, 16);
    tempCtx.fill();

    tempCtx.drawImage(exportCanvas, padding, padding, qrSize, qrSize);

    if (frameText) {
      tempCtx.font = "bold 16px Arial, sans-serif";
      tempCtx.fillStyle = fgColor;
      tempCtx.textAlign = "center";
      tempCtx.fillText(frameText, totalWidth / 2, totalHeight - 16);
    }

    tempCanvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, "qrcode.png");
    }, "image/png");
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const presetColors = [
    { fg: "#000000", bg: "#ffffff", label: "Classic" },
    { fg: "#6366f1", bg: "#eef2ff", label: "Indigo" },
    { fg: "#ec4899", bg: "#fdf2f8", label: "Pink" },
    { fg: "#059669", bg: "#ecfdf5", label: "Emerald" },
    { fg: "#ea580c", bg: "#fff7ed", label: "Orange" },
    { fg: "#7c3aed", bg: "#f5f3ff", label: "Violet" },
  ];

  return (
    <div className="flex-1 flex flex-col">
      {/* Header */}
      <header className="gradient-bg py-6 px-4 text-center text-white">
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
          ✨ QR Code Generator
        </h1>
        <p className="text-sm md:text-base mt-1 opacity-90">
          สร้าง QR Code สวยๆ ได้ง่ายๆ ในไม่กี่คลิก
        </p>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-6 md:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Panel - Settings */}
          <div className="space-y-5">
            {/* Tab Selection */}
            <div className="card p-4">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                ประเภทข้อมูล
              </h2>
              <div className="flex gap-2 flex-wrap">
                {TABS.map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`tab-btn ${activeTab === tab.key ? "active" : ""}`}
                  >
                    <span className="mr-1">{tab.icon}</span>
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Input Section */}
            <div className="card p-4 animate-fade-in" key={activeTab}>
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                ข้อมูล
              </h2>

              {activeTab === "url" && (
                <input
                  type="url"
                  className="input-field"
                  placeholder="https://example.com"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                />
              )}

              {activeTab === "text" && (
                <textarea
                  className="input-field resize-none"
                  rows={4}
                  placeholder="พิมพ์ข้อความที่ต้องการ..."
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                />
              )}

              {activeTab === "wifi" && (
                <div className="space-y-3">
                  <input
                    className="input-field"
                    placeholder="ชื่อ WiFi (SSID)"
                    value={wifiData.ssid}
                    onChange={(e) =>
                      setWifiData({ ...wifiData, ssid: e.target.value })
                    }
                  />
                  <input
                    className="input-field"
                    type="password"
                    placeholder="รหัสผ่าน"
                    value={wifiData.password}
                    onChange={(e) =>
                      setWifiData({ ...wifiData, password: e.target.value })
                    }
                  />
                  <select
                    className="input-field"
                    value={wifiData.encryption}
                    onChange={(e) =>
                      setWifiData({
                        ...wifiData,
                        encryption: e.target.value as WifiData["encryption"],
                      })
                    }
                  >
                    <option value="WPA">WPA/WPA2</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">ไม่มีรหัสผ่าน</option>
                  </select>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      className="w-4 h-4 rounded accent-indigo-500"
                      checked={wifiData.hidden}
                      onChange={(e) =>
                        setWifiData({ ...wifiData, hidden: e.target.checked })
                      }
                    />
                    Hidden Network
                  </label>
                </div>
              )}

              {activeTab === "vcard" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      className="input-field"
                      placeholder="ชื่อ"
                      value={vcardData.firstName}
                      onChange={(e) =>
                        setVcardData({ ...vcardData, firstName: e.target.value })
                      }
                    />
                    <input
                      className="input-field"
                      placeholder="นามสกุล"
                      value={vcardData.lastName}
                      onChange={(e) =>
                        setVcardData({ ...vcardData, lastName: e.target.value })
                      }
                    />
                  </div>
                  <input
                    className="input-field"
                    type="tel"
                    placeholder="เบอร์โทร"
                    value={vcardData.phone}
                    onChange={(e) =>
                      setVcardData({ ...vcardData, phone: e.target.value })
                    }
                  />
                  <input
                    className="input-field"
                    type="email"
                    placeholder="อีเมล"
                    value={vcardData.email}
                    onChange={(e) =>
                      setVcardData({ ...vcardData, email: e.target.value })
                    }
                  />
                  <input
                    className="input-field"
                    placeholder="องค์กร / บริษัท"
                    value={vcardData.organization}
                    onChange={(e) =>
                      setVcardData({
                        ...vcardData,
                        organization: e.target.value,
                      })
                    }
                  />
                  <input
                    className="input-field"
                    placeholder="ตำแหน่ง"
                    value={vcardData.title}
                    onChange={(e) =>
                      setVcardData({ ...vcardData, title: e.target.value })
                    }
                  />
                  <input
                    className="input-field"
                    type="url"
                    placeholder="เว็บไซต์"
                    value={vcardData.url}
                    onChange={(e) =>
                      setVcardData({ ...vcardData, url: e.target.value })
                    }
                  />
                </div>
              )}
            </div>

            {/* Color Settings */}
            <div className="card p-4">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                สีสัน
              </h2>

              {/* Presets */}
              <div className="flex gap-2 flex-wrap mb-4">
                {presetColors.map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => {
                      setFgColor(preset.fg);
                      setBgColor(preset.bg);
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-200 hover:border-indigo-300 hover:bg-indigo-50 transition-all"
                    title={preset.label}
                  >
                    <span
                      className="w-3 h-3 rounded-full border border-gray-300"
                      style={{ background: preset.fg }}
                    />
                    <span
                      className="w-3 h-3 rounded-full border border-gray-300"
                      style={{ background: preset.bg }}
                    />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>

              {/* Custom Colors */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    Foreground
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="color-input-wrapper">
                      <input
                        type="color"
                        value={fgColor}
                        onChange={(e) => setFgColor(e.target.value)}
                      />
                    </div>
                    <input
                      type="text"
                      className="input-field font-mono text-xs"
                      value={fgColor}
                      onChange={(e) => setFgColor(e.target.value)}
                      maxLength={7}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    Background
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="color-input-wrapper">
                      <input
                        type="color"
                        value={bgColor}
                        onChange={(e) => setBgColor(e.target.value)}
                      />
                    </div>
                    <input
                      type="text"
                      className="input-field font-mono text-xs"
                      value={bgColor}
                      onChange={(e) => setBgColor(e.target.value)}
                      maxLength={7}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Frame Text */}
            <div className="card p-4">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                ข้อความกรอบ (Frame Text)
              </h2>
              <input
                className="input-field"
                placeholder="เช่น SCAN ME, สแกนที่นี่..."
                value={frameText}
                onChange={(e) => setFrameText(e.target.value)}
                maxLength={30}
              />
            </div>
          </div>

          {/* Right Panel - Preview & Export */}
          <div className="space-y-5">
            {/* QR Preview */}
            <div className="card p-5">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4 text-center">
                ตัวอย่าง QR Code
              </h2>

              <div
                className="qr-preview-container qr-glow animate-fade-in"
                style={{ background: bgColor }}
              >
                {hasContent ? (
                  <div className="qr-frame">
                    <canvas ref={canvasRef} className="rounded-lg" />
                    {frameText && (
                      <div
                        className="qr-frame-text mt-2"
                        style={{ color: fgColor }}
                      >
                        {frameText}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-10 text-gray-400">
                    <svg
                      className="w-16 h-16 mb-3 opacity-30"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.5}
                        d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z"
                      />
                    </svg>
                    <p className="text-sm font-medium">กรุณากรอกข้อมูลด้านซ้าย</p>
                    <p className="text-xs mt-1">QR Code จะแสดงที่นี่</p>
                  </div>
                )}
              </div>
            </div>

            {/* Export Buttons */}
            <div className="card p-4">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                ดาวน์โหลด
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => handleExport("png")}
                  disabled={!hasContent}
                  className="btn-primary disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  PNG
                </button>
                <button
                  onClick={() => handleExport("svg")}
                  disabled={!hasContent}
                  className="btn-outline disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                  </svg>
                  SVG
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center py-4 text-xs text-gray-400 border-t border-gray-200">
        QR Code Generator &mdash; Built with Next.js & qrcode.js
      </footer>
    </div>
  );
}
