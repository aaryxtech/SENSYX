import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';

// Configure PDF.js worker via Vite bundled asset URL
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export const MAX_IMAGE_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_AUDIO_FILE_BYTES = 14 * 1024 * 1024;
export const MAX_DOC_FILE_BYTES = 20 * 1024 * 1024;

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export async function fileToResizedImageDataUrl(file: File, maxDimension = 1600): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (PNG, JPEG, WebP, or GIF).');
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    throw new Error('Image is larger than 10 MB. Please choose a smaller image.');
  }
  const original = await readFileAsDataUrl(file);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const { width, height } = img;
      if (width <= maxDimension && height <= maxDimension && file.size < 2.5 * 1024 * 1024) {
        resolve(original);
        return;
      }
      const scale = Math.min(1, maxDimension / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(original);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const outputMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
      resolve(canvas.toDataURL(outputMime, 0.86));
    };
    img.onerror = () => resolve(original);
    img.src = original;
  });
}

export async function blobToBase64Audio(blob: Blob): Promise<{ data: string; format: string; mimeType: string }> {
  if (blob.size > MAX_AUDIO_FILE_BYTES) {
    throw new Error('Audio file exceeds the 14 MB upload limit.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read audio data.'));
    reader.readAsDataURL(blob);
  });
  const base64 = dataUrl.split(',')[1] || '';
  const mime = blob.type || 'audio/wav';
  let format = 'wav';
  if (mime.includes('mp3') || mime.includes('mpeg')) format = 'mp3';
  else if (mime.includes('webm')) format = 'webm';
  else if (mime.includes('ogg')) format = 'ogg';
  else if (mime.includes('mp4') || mime.includes('m4a')) format = 'mp4';
  else if (mime.includes('flac')) format = 'flac';
  else if (mime.includes('aac')) format = 'aac';
  return { data: base64, format, mimeType: mime };
}

export interface ExtractedDocument {
  title: string;
  text: string;
  pageCount: number;
  kind: 'pdf' | 'docx' | 'text';
}

export async function extractTextFromDocument(file: File): Promise<ExtractedDocument> {
  if (file.size > MAX_DOC_FILE_BYTES) {
    throw new Error('Document exceeds the 20 MB limit.');
  }
  const ext = file.name.toLowerCase().split('.').pop() || '';
  const isPdf = file.type === 'application/pdf' || ext === 'pdf';
  const isDocx =
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || ext === 'docx';

  if (isPdf) {
    const buffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;
    const pages: string[] = [];
    const maxPages = Math.min(pdf.numPages, 60);
    for (let i = 1; i <= maxPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ('str' in item ? String(item.str) : ''))
        .filter(Boolean);
      const joined = strings.join(' ').replace(/\s+/g, ' ').trim();
      if (joined) pages.push(`[Page ${i}]\n${joined}`);
    }
    const text = pages.join('\n\n').trim();
    if (!text) {
      throw new Error('No selectable text was found in this PDF. It may be a scanned image — try uploading a page screenshot in Vision for OCR.');
    }
    return {
      title: file.name,
      text,
      pageCount: pdf.numPages,
      kind: 'pdf',
    };
  }

  if (isDocx) {
    const buffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer: buffer });
    const text = result.value.trim();
    if (!text) {
      throw new Error('This Word document appears to be empty.');
    }
    return {
      title: file.name,
      text,
      pageCount: Math.max(1, Math.ceil(text.length / 2600)),
      kind: 'docx',
    };
  }

  // Plain text / Markdown / HTML / CSV / JSON
  const raw = await file.text();
  if (!raw.trim()) {
    throw new Error('This text file is empty.');
  }
  const cleaned = ext === 'html' || ext === 'htm'
    ? raw.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    : raw.trim();

  return {
    title: file.name,
    text: cleaned,
    pageCount: Math.max(1, Math.ceil(cleaned.length / 2600)),
    kind: 'text',
  };
}

export async function captureVideoFrameAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.src = url;
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(1, video.duration / 4 || 0);
    };
    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 1280 / Math.max(video.videoWidth || 640, video.videoHeight || 360));
        canvas.width = Math.max(1, Math.round((video.videoWidth || 640) * scale));
        canvas.height = Math.max(1, Math.round((video.videoHeight || 360) * scale));
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        URL.revokeObjectURL(url);
        resolve(dataUrl);
      } catch {
        URL.revokeObjectURL(url);
        reject(new Error('Could not capture a frame from that video.'));
      }
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This browser could not decode the selected video file.'));
    };
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
