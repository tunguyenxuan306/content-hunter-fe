"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { apiUrl } from "@/lib/api";

type EditableMedia = {
  file_name: string;
  mime_type: string;
  file_url: string;
  width: number;
  height: number;
  usage_permissions: string;
};

type Props = {
  asset: EditableMedia;
  token: string;
  locale: string;
  onClose: () => void;
  onSave: (file: File, usagePermissions: string) => Promise<void>;
};

const aspectRatios: Record<string, number | null> = {
  original: null,
  square: 1,
  portrait: 4 / 5,
  landscape: 1.91,
};

export default function MediaImageEditor({ asset, token, locale, onClose, onSave }: Props) {
  const isVietnamese = locale.startsWith("vi");
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [ratio, setRatio] = useState("original");
  const [zoom, setZoom] = useState(1);
  const [cropX, setCropX] = useState(50);
  const [cropY, setCropY] = useState(50);
  const [rotation, setRotation] = useState(0);
  const [flipX, setFlipX] = useState(false);
  const [flipY, setFlipY] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [resize, setResize] = useState(100);

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = "";
    let active = true;
    setImage(null);
    setLoadError("");
    fetch(apiUrl(asset.file_url), {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then((response) => {
        if (!response.ok) throw new Error("image_load_failed");
        return response.blob();
      })
      .then((blob) => new Promise<HTMLImageElement>((resolve, reject) => {
        const loaded = new window.Image();
        objectUrl = URL.createObjectURL(blob);
        loaded.onload = () => resolve(loaded);
        loaded.onerror = () => reject(new Error("image_decode_failed"));
        loaded.src = objectUrl;
      }))
      .then((loaded) => { if (active) setImage(loaded); })
      .catch(() => { if (active && !controller.signal.aborted) setLoadError(isVietnamese ? "Không thể mở ảnh gốc." : "The original image could not be opened."); });
    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [asset.file_url, isVietnamese, token]);

  const dimensions = useMemo(() => {
    if (!image) return { width: 0, height: 0 };
    let width = image.naturalWidth / zoom;
    let height = image.naturalHeight / zoom;
    const aspect = aspectRatios[ratio];
    if (aspect) {
      if (width / height > aspect) width = height * aspect;
      else height = width / aspect;
    }
    if (rotation % 180) [width, height] = [height, width];
    const outputScale = Math.min(resize / 100, 4096 / Math.max(width, height));
    return { width: Math.max(1, Math.round(width * outputScale)), height: Math.max(1, Math.round(height * outputScale)) };
  }, [image, ratio, resize, rotation, zoom]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || !image) return;

    let cropWidth = image.naturalWidth / zoom;
    let cropHeight = image.naturalHeight / zoom;
    const aspect = aspectRatios[ratio];
    if (aspect) {
      if (cropWidth / cropHeight > aspect) cropWidth = cropHeight * aspect;
      else cropHeight = cropWidth / aspect;
    }
    const x = (image.naturalWidth - cropWidth) * cropX / 100;
    const y = (image.naturalHeight - cropHeight) * cropY / 100;
    const unrotatedWidth = rotation % 180 ? cropHeight : cropWidth;
    const unrotatedHeight = rotation % 180 ? cropWidth : cropHeight;
    const scale = Math.min(resize / 100, 4096 / Math.max(unrotatedWidth, unrotatedHeight));
    canvas.width = Math.max(1, Math.round(unrotatedWidth * scale));
    canvas.height = Math.max(1, Math.round(unrotatedHeight * scale));
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
    context.translate(canvas.width / 2, canvas.height / 2);
    context.scale(scale, scale);
    context.rotate(rotation * Math.PI / 180);
    context.scale(flipX ? -1 : 1, flipY ? -1 : 1);
    context.drawImage(image, x, y, cropWidth, cropHeight, -cropWidth / 2, -cropHeight / 2, cropWidth, cropHeight);
    context.restore();
  }, [brightness, contrast, cropX, cropY, flipX, flipY, image, ratio, resize, rotation, saturation, zoom]);

  function applyRatio(nextRatio: string) {
    setRatio(nextRatio);
    setZoom(1);
    setCropX(50);
    setCropY(50);
  }

  function reset() {
    setRatio("original");
    setZoom(1);
    setCropX(50);
    setCropY(50);
    setRotation(0);
    setFlipX(false);
    setFlipY(false);
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setResize(100);
  }

  async function saveEditedImage() {
    const canvas = canvasRef.current;
    if (!canvas || saving) return;
    setSaving(true);
    setLoadError("");
    try {
      const requestedMimeType = asset.mime_type === "image/jpeg" ? "image/jpeg" : asset.mime_type === "image/webp" ? "image/webp" : "image/png";
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => result ? resolve(result) : reject(new Error("image_export_failed")), requestedMimeType, 0.94);
      });
      const mimeType = blob.type || "image/png";
      const extension = mimeType === "image/jpeg" ? ".jpg" : mimeType === "image/webp" ? ".webp" : ".png";
      const baseName = asset.file_name.replace(/\.[^.]+$/, "") || "image";
      await onSave(new File([blob], `${baseName}-edited${extension}`, { type: mimeType, lastModified: Date.now() }), asset.usage_permissions);
    } catch {
      setLoadError(isVietnamese ? "Không thể lưu ảnh đã chỉnh sửa. Hãy thử lại." : "Could not save the edited image. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const labels = isVietnamese ? {
    title: "Chỉnh sửa ảnh",
    crop: "Tỷ lệ cắt",
    original: "Gốc",
    square: "Vuông 1:1",
    portrait: "Dọc 4:5",
    landscape: "Ngang 1.91:1",
    zoom: "Thu phóng vùng cắt",
    horizontal: "Vị trí ngang",
    vertical: "Vị trí dọc",
    rotateLeft: "Xoay trái",
    rotateRight: "Xoay phải",
    flipHorizontal: "Lật ngang",
    flipVertical: "Lật dọc",
    brightness: "Độ sáng",
    contrast: "Tương phản",
    saturation: "Bão hòa",
    resize: "Kích thước xuất",
    reset: "Khôi phục ảnh gốc",
    save: "Lưu thành ảnh mới",
    cancel: "Đóng",
    loading: "Đang tải ảnh…",
  } : {
    title: "Edit image",
    crop: "Crop ratio",
    original: "Original",
    square: "Square 1:1",
    portrait: "Portrait 4:5",
    landscape: "Landscape 1.91:1",
    zoom: "Crop zoom",
    horizontal: "Horizontal position",
    vertical: "Vertical position",
    rotateLeft: "Rotate left",
    rotateRight: "Rotate right",
    flipHorizontal: "Flip horizontal",
    flipVertical: "Flip vertical",
    brightness: "Brightness",
    contrast: "Contrast",
    saturation: "Saturation",
    resize: "Output size",
    reset: "Restore original",
    save: "Save as new image",
    cancel: "Close",
    loading: "Loading image…",
  };

  return <div role="dialog" aria-modal="true" aria-label={labels.title} onClick={onClose} className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-slate-950/70 p-3 sm:p-6">
    <section onClick={(event) => event.stopPropagation()} className="my-auto grid max-h-[95vh] w-full max-w-6xl gap-4 overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:p-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
      <div className="min-w-0">
        <div className="mb-3 flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">{labels.title}</h2><p className="mt-1 truncate text-xs text-slate-500">{asset.file_name} · {dimensions.width} × {dimensions.height}</p></div><button type="button" onClick={onClose} className="rounded-lg border px-3 py-2 text-sm">{labels.cancel}</button></div>
        <div className="grid min-h-64 place-items-center overflow-hidden rounded-xl bg-slate-950 p-3 sm:min-h-[55vh]">
          {image ? <canvas ref={canvasRef} aria-label={labels.title} className="max-h-[55vh] max-w-full object-contain" /> : loadError ? <p role="alert" className="text-sm text-red-300">{loadError}</p> : <p className="text-sm text-white">{labels.loading}</p>}
        </div>
        {loadError && image && <p role="alert" className="mt-2 text-sm text-red-600">{loadError}</p>}
      </div>
      <div className="space-y-4">
        <label className="block text-sm">{labels.crop}<select value={ratio} onChange={(event) => applyRatio(event.target.value)} className="mt-1 w-full rounded-lg border p-2.5"><option value="original">{labels.original}</option><option value="square">{labels.square}</option><option value="portrait">{labels.portrait}</option><option value="landscape">{labels.landscape}</option></select></label>
        <label className="block text-sm">{labels.zoom}: {zoom.toFixed(1)}×<input type="range" min="1" max="4" step="0.1" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} className="mt-1 w-full" /></label>
        <label className="block text-sm">{labels.horizontal}<input type="range" min="0" max="100" value={cropX} onChange={(event) => setCropX(Number(event.target.value))} className="mt-1 w-full" /></label>
        <label className="block text-sm">{labels.vertical}<input type="range" min="0" max="100" value={cropY} onChange={(event) => setCropY(Number(event.target.value))} className="mt-1 w-full" /></label>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setRotation((value) => (value + 270) % 360)} className="rounded-lg border px-3 py-2 text-sm">↶ {labels.rotateLeft}</button>
          <button type="button" onClick={() => setRotation((value) => (value + 90) % 360)} className="rounded-lg border px-3 py-2 text-sm">↷ {labels.rotateRight}</button>
          <button type="button" onClick={() => setFlipX((value) => !value)} aria-pressed={flipX} className="rounded-lg border px-3 py-2 text-sm">⇋ {labels.flipHorizontal}</button>
          <button type="button" onClick={() => setFlipY((value) => !value)} aria-pressed={flipY} className="rounded-lg border px-3 py-2 text-sm">⇅ {labels.flipVertical}</button>
        </div>
        <label className="block text-sm">{labels.brightness}: {brightness}%<input type="range" min="50" max="150" value={brightness} onChange={(event) => setBrightness(Number(event.target.value))} className="mt-1 w-full" /></label>
        <label className="block text-sm">{labels.contrast}: {contrast}%<input type="range" min="50" max="150" value={contrast} onChange={(event) => setContrast(Number(event.target.value))} className="mt-1 w-full" /></label>
        <label className="block text-sm">{labels.saturation}: {saturation}%<input type="range" min="0" max="200" value={saturation} onChange={(event) => setSaturation(Number(event.target.value))} className="mt-1 w-full" /></label>
        <label className="block text-sm">{labels.resize}: {resize}%<input type="range" min="25" max="100" step="25" value={resize} onChange={(event) => setResize(Number(event.target.value))} className="mt-1 w-full" /></label>
        <div className="flex flex-wrap justify-between gap-2 border-t pt-3"><button type="button" onClick={reset} className="rounded-lg border px-3 py-2 text-sm">{labels.reset}</button><button type="button" disabled={!image || saving} onClick={() => void saveEditedImage()} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving ? (isVietnamese ? "Đang lưu…" : "Saving…") : labels.save}</button></div>
      </div>
    </section>
  </div>;
}
