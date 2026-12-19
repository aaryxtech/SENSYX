import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Aperture, Upload, Send } from 'lucide-react';
import {
  ModuleShell,
  Panel,
  PrimaryButton,
  SecondaryButton,
  ErrorBanner,
  OutputActions,
  type NavigateFn,
} from '../components/ModuleUI';
import { useAccessibility } from '../context/AccessibilityContext';
import { runAITask } from '../lib/ai';
import { fileToResizedImageDataUrl } from '../lib/files';
import { speakText, stopSpeaking } from '../lib/speech';
import { addHistoryEntry } from '../lib/storage';

export const SceneModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { prefs, serverStatus } = useAccessibility();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const uploadRef = useRef<HTMLInputElement>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [snapshot, setSnapshot] = useState('');
  const [mode, setMode] = useState<'scene' | 'objects' | 'text' | 'summary'>('scene');
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      stopCamera();
      stopSpeaking();
    };
  }, []);

  const startCamera = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setError('Camera permission was denied or unavailable. You can upload a photo instead.');
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const captureFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setError('Camera feed is still warming up. Please try again in a second.');
      return;
    }
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1400 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setSnapshot(dataUrl);
    stopCamera();
    analyze(dataUrl);
  };

  const handleUpload = async (file?: File | null) => {
    if (!file) return;
    setError('');
    try {
      const dataUrl = await fileToResizedImageDataUrl(file);
      setSnapshot(dataUrl);
      await analyze(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load image.');
    } finally {
      if (uploadRef.current) uploadRef.current.value = '';
    }
  };

  const analyze = async (imgUrl?: string, customQ?: string) => {
    const targetImg = imgUrl || snapshot;
    if (!targetImg) {
      setError('Capture a frame or upload a photo first.');
      return;
    }
    setLoading(true);
    setError('');
    const prompts = {
      scene: 'Describe this captured scene clearly for a user with low vision: setting, main objects, layout, signage, and notable details.',
      objects: 'Identify the main visible objects and signs in this scene with concise spatial positions.',
      text: 'Read and extract any visible text, labels, prices, menus, or signs in this scene.',
      summary: 'Give a quick 2-3 sentence summary of what appears in this image.',
    };
    try {
      const res = await runAITask({
        task: 'vision',
        systemPrompt:
          'You are SONNIXX Scene. Describe only what is visibly present in this single still image. Do not give safety guarantees for walking or obstacle avoidance.',
        prompt: customQ?.trim() ? `Answer based on this captured photo: ${customQ.trim()}` : prompts[mode],
        images: [targetImg],
      });
      setResult(res.text);
      addHistoryEntry({
        moduleId: 'scene',
        title: customQ ? `Scene Q&A` : `Scene ${mode}`,
        preview: res.text.slice(0, 120),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Scene analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModuleShell
      title="Scene"
      subtitle="On-demand camera capture (or photo upload) for scene descriptions, object recognition, text detection, summaries, and follow-up visual questions."
      categoryLabel="Visual Accessibility"
      category="visual"
      onBack={() => {
        stopCamera();
        onNavigate('home');
      }}
      aiNote
      aiConfigured={serverStatus?.aiConfigured ?? true}
    >
      <p className="mb-5 text-xs rounded-lg border px-3.5 py-2.5" style={{ backgroundColor: 'var(--snx-surface)', borderColor: 'var(--snx-border)', color: 'var(--snx-text-muted)' }}>
        Note: Scene analyzes single captured photos on demand. It does not perform continuous live tracking, obstacle detection, or safe navigation guidance.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {!cameraActive ? (
              <PrimaryButton onClick={startCamera}>
                <Camera className="w-4 h-4" />
                Open camera
              </PrimaryButton>
            ) : (
              <>
                <PrimaryButton onClick={captureFrame}>
                  <Aperture className="w-4 h-4" />
                  Capture & analyze
                </PrimaryButton>
                <SecondaryButton onClick={stopCamera}>
                  <CameraOff className="w-4 h-4" />
                  Stop camera
                </SecondaryButton>
              </>
            )}

            <input ref={uploadRef} type="file" accept="image/*" className="sr-only" onChange={(e) => handleUpload(e.target.files?.[0])} />
            <SecondaryButton onClick={() => uploadRef.current?.click()}>
              <Upload className="w-4 h-4" />
              Upload photo
            </SecondaryButton>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['scene', 'Scene description'],
                ['objects', 'Objects'],
                ['text', 'Read text'],
                ['summary', 'Summary'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
                style={{
                  backgroundColor: mode === id ? 'var(--snx-accent)' : 'var(--snx-bg)',
                  borderColor: mode === id ? 'var(--snx-accent)' : 'var(--snx-border)',
                  color: mode === id ? '#fff' : 'var(--snx-text)',
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="rounded-xl border overflow-hidden min-h-64 flex items-center justify-center bg-black/5" style={{ borderColor: 'var(--snx-border)' }}>
            {cameraActive ? (
              <video ref={videoRef} playsInline muted className="w-full max-h-80 object-cover" />
            ) : snapshot ? (
              <img src={snapshot} alt="Captured scene frame" className="w-full max-h-80 object-contain" />
            ) : (
              <div className="text-center p-8 text-sm" style={{ color: 'var(--snx-text-muted)' }}>
                Click “Open camera” to grant camera access, or upload an image file.
              </div>
            )}
          </div>

          {snapshot && (
            <div className="flex flex-wrap gap-2">
              <SecondaryButton onClick={() => analyze()} disabled={loading}>
                Re-analyze with selected mode
              </SecondaryButton>
              <SecondaryButton
                onClick={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                  setSnapshot('');
                  setResult('');
                  setQuestion('');
                  setError('');
                }}
              >
                Clear frame
              </SecondaryButton>
            </div>
          )}

          <ErrorBanner message={error} onDismiss={() => setError('')} />
        </Panel>

        <Panel className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="snx-heading-font text-lg font-bold">Scene insights</h2>
            {result && (
              <OutputActions
                text={result}
                filename="sonnixx-scene.txt"
                onSpeak={() =>
                  speakText({
                    text: result,
                    lang: prefs.preferredLanguage,
                    rate: prefs.speechRate,
                    onStart: () => setIsSpeaking(true),
                    onEnd: () => setIsSpeaking(false),
                  })
                }
                onStop={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                }}
                isSpeaking={isSpeaking}
              />
            )}
          </div>

          <div
            className="flex-1 min-h-56 rounded-xl border p-4 text-sm whitespace-pre-wrap leading-relaxed overflow-y-auto"
            style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}
          >
            {loading
              ? 'Analyzing captured frame...'
              : result || <span style={{ color: 'var(--snx-text-muted)' }}>Descriptions and detected text will appear here.</span>}
          </div>

          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (question.trim()) analyze(undefined, question);
            }}
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a follow-up question about this frame..."
              className="flex-1 rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
            />
            <SecondaryButton type="submit" disabled={!snapshot || !question.trim() || loading}>
              <Send className="w-4 h-4" />
              Ask
            </SecondaryButton>
          </form>
        </Panel>
      </div>
    </ModuleShell>
  );
};
