import { HtmlFrame } from "@getpaseo/plugin/client/ui";
import { iconSize, uploadedIcon } from "../shared/visuals";
import { useUI } from "./ui";

// The picker lives in Paseo's isolated frame. No file name or SVG markup crosses the bridge.
function picker(dark: boolean): string {
  return `<style>
    body { margin: 0 }
    label { position: relative; display: flex; height: 42px; gap: 8px; border-radius: 8px;
      align-items: center; justify-content: center; font: 600 14px system-ui;
      color: ${dark ? "#F6F6F4" : "#242521"}; border: 1px solid ${dark ? "#424446" : "#D6D7D1"} }
    label:focus-within { outline: 2px solid; outline-offset: -2px }
    label:hover { background: #88888818 }
    input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer }
  </style>
  <label>
    <svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" fill="none"
      stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
      <path d="M12 16V3M6 9l6-6 6 6M3 16v4h18v-4"/>
    </svg>Upload image
    <input type="file" aria-label="Upload image" accept="image/svg+xml,image/png,image/jpeg,image/webp,image/gif,image/avif">
  </label>
  <script>
    const input = document.querySelector("input");
    const send = message => window.parent.postMessage(message, "*");
    input.onchange = async () => {
      const file = input.files[0];
      if (!file) return;
      input.value = "";
      if (file.size > 8 * 1024 * 1024) return send("large");
      if (!file.size || !input.accept.split(",").includes(file.type)) return send("invalid");
      input.disabled = true;
      send("busy");
      const url = URL.createObjectURL(file);
      try {
        const image = new Image();
        image.src = url;
        await image.decode();
        const w = image.naturalWidth, h = image.naturalHeight;
        if (!w || !h || w * h > 32000000) return send("invalid");
        const canvas = document.createElement("canvas");
        const size = canvas.width = canvas.height = ${iconSize};
        const ctx = canvas.getContext("2d");
        const scale = size / Math.max(w, h);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(image, (size - w * scale) / 2, (size - h * scale) / 2, w * scale, h * scale);
        send({ png: canvas.toDataURL("image/png").split(",")[1] });
      } catch (error) {
        console.error("Project image decode failed", error);
        send("invalid");
      } finally {
        URL.revokeObjectURL(url);
        input.disabled = false;
      }
    };
  </script>`;
}

export function IconUpload({ onPick, onError, onStart }: {
  onPick: (image: { png: string }) => void; onError: (message: string) => void; onStart: () => void;
}) {
  const { tone } = useUI();
  function receive(message: unknown) {
    if (message === "busy") return onStart();
    if (message === "large") return onError("Choose an image up to 8 MB.");
    const image = uploadedIcon.safeParse(message);
    if (image.success) onPick(image.data);
    else onError("Can’t read this image. Try a different file.");
  }
  return <HtmlFrame height={44} scrollEnabled={false} html={picker(tone.paper !== "#FFFFFF")}
    onMessage={receive} onError={error => {
      console.error("Project icon picker failed", error);
      onError("Couldn’t open the image picker.");
    }} />;
}
