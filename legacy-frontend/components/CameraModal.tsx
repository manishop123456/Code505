"use client";
import { useEffect, useRef, useState } from "react";

/** Live camera via getUserMedia. Only works in a secure context (https or localhost). */
export default function CameraModal({ onCapture, onClose }: { onCapture: (b: Blob) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let stream: MediaStream | undefined;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then((s) => { stream = s; if (video.current) video.current.srcObject = s; })
      .catch(() => setErr("Camera permission denied or unavailable. Use “Take photo” or “Upload” instead."));
    return () => stream?.getTracks().forEach((t) => t.stop());
  }, []);

  function snap() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0);
    c.toBlob((b) => b && onCapture(b), "image/jpeg", 0.9);
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black">
      {err ? <p className="m-auto max-w-xs p-6 text-center text-sm">{err}</p> : <video ref={video} autoPlay playsInline muted className="min-h-0 flex-1 object-cover" />}
      <div className="flex items-center justify-around p-5">
        <button onClick={onClose} className="rounded-xl px-4 py-3 text-sm text-muted">Cancel</button>
        {!err && <button onClick={snap} aria-label="Capture photo" className="h-16 w-16 rounded-full border-4 border-white bg-white/20" />}
        <span className="w-16" />
      </div>
    </div>
  );
}
