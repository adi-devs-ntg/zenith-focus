import React, { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as blazeface from '@tensorflow-models/blazeface';
import { Target, ShieldAlert } from 'lucide-react';

interface VisionGuardProps {
  isActive: boolean;
  onPresenceChange: (isPresent: boolean) => void;
  isEnabled: boolean;
}

const xhrLoad = <T,>(url: string, responseType: 'json' | 'arraybuffer'): Promise<T> =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.responseType = responseType;
    xhr.onload = () => {
      if (xhr.status === 0 || (xhr.status >= 200 && xhr.status < 300)) {
        resolve(xhr.response as T);
      } else {
        reject(new Error(`HTTP ${xhr.status} loading ${url}`));
      }
    };
    xhr.onerror = () => reject(new Error(`Failed to load ${url}`));
    xhr.send();
  });

const createLocalBlazeFaceIOHandler = (modelJsonUrl: string): tf.io.IOHandler => ({
  load: async () => {
    const modelJson = await xhrLoad<{
      modelTopology: Record<string, unknown>;
      format?: string;
      generatedBy?: string;
      convertedBy?: string;
      weightsManifest?: Array<{ paths: string[]; weights: tf.io.WeightsManifestEntry[] }>;
    }>(modelJsonUrl, 'json');

    const manifest = modelJson.weightsManifest || [];
    const weightSpecs = manifest.flatMap((group) => group.weights);
    const shardUrls = manifest.flatMap((group) =>
      group.paths.map((p) => new URL(p, modelJsonUrl).href)
    );

    const shardBuffers = await Promise.all(
      shardUrls.map((url) => xhrLoad<ArrayBuffer>(url, 'arraybuffer'))
    );
    const totalBytes = shardBuffers.reduce((sum, buf) => sum + buf.byteLength, 0);
    const combined = new Uint8Array(totalBytes);
    let offset = 0;
    for (const buf of shardBuffers) {
      combined.set(new Uint8Array(buf), offset);
      offset += buf.byteLength;
    }

    return {
      modelTopology: modelJson.modelTopology,
      format: modelJson.format,
      generatedBy: modelJson.generatedBy,
      convertedBy: modelJson.convertedBy,
      weightSpecs,
      weightData: combined.buffer,
    };
  },
});

const acquireCameraStream = async (): Promise<MediaStream> => {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera API unavailable in this environment');
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 160 }, height: { ideal: 120 }, frameRate: { ideal: 10, max: 15 } }
    });
  } catch {
    return await navigator.mediaDevices.getUserMedia({ video: true });
  }
};

export const VisionGuard: React.FC<VisionGuardProps> = ({ isActive, onPresenceChange, isEnabled }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [model, setModel] = useState<any>(null);
  const [streamReady, setStreamReady] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef<number>(0);
  const missingFramesRef = useRef<number>(0);

  useEffect(() => {
    let cancelled = false;
    const loadModel = async () => {
      try {
        console.log("VisionGuard: Loading TensorFlow backend...");
        await tf.ready();
        console.log("VisionGuard: TensorFlow ready. Loading Blazeface...");
        // Load local BlazeFace via XHR IOHandler so file:// in Electron works without fetch() restrictions
        const modelUrl = new URL('models/blazeface/model.json', window.location.href).href;
        let loadedModel;
        try {
          loadedModel = await blazeface.load({ modelUrl: createLocalBlazeFaceIOHandler(modelUrl) });
        } catch (localErr) {
          console.warn("VisionGuard: Local model load failed, falling back to default CDN:", localErr);
          loadedModel = await blazeface.load();
        }
        if (cancelled) return;
        console.log("VisionGuard: Blazeface loaded successfully.");
        setModel(loadedModel);
      } catch (err) {
        if (cancelled) return;
        console.error("VisionGuard: Model Load Error:", err);
        setError(`Model Error: ${err instanceof Error ? err.message : String(err)}`);
      }
    };
    if (isEnabled && !model) {
      setError(null);
      loadModel();
    } else if (!isEnabled && model) {
      try {
        model.dispose?.();
        tf.disposeVariables();
      } catch {
        // ignore disposal errors
      }
      setModel(null);
    }
    return () => {
      cancelled = true;
    };
  }, [isEnabled, model]);

  useEffect(() => {
    if (!isEnabled) {
      setStreamReady(false);
      setFaceDetected(false);
      onPresenceChange(false);
      return;
    }

    let cancelled = false;
    let activeStream: MediaStream | null = null;

    const startCamera = async () => {
      try {
        setError(null);
        setStreamReady(false);
        console.log("VisionGuard: Requesting camera access...");
        const acquiredStream = await acquireCameraStream();
        if (cancelled) {
          acquiredStream.getTracks().forEach((t) => t.stop());
          return;
        }
        activeStream = acquiredStream;
        console.log("VisionGuard: Camera access granted.");
        const video = videoRef.current;
        if (video) {
          video.srcObject = acquiredStream;
          const markReady = () => {
            if (!cancelled) setStreamReady(true);
          };
          video.onloadeddata = markReady;
          if (video.readyState >= 2) markReady();
          video.play().catch(() => {});
        }
      } catch (err) {
        if (cancelled) return;
        console.error("VisionGuard: Camera Error:", err);
        const msg = err instanceof Error && err.name === 'NotFoundError'
          ? 'No camera device detected'
          : `Camera Error: ${err instanceof Error ? err.message : String(err)}`;
        setError(msg);
      }
    };

    // Debounce slightly so React StrictMode double-mount does not open two concurrent camera streams
    const startTimer = window.setTimeout(startCamera, 50);

    return () => {
      cancelled = true;
      window.clearTimeout(startTimer);
      if (activeStream) activeStream.getTracks().forEach((t) => t.stop());
    };
  }, [isEnabled]);

  useEffect(() => {
    if (!isEnabled || !model || !streamReady) return;
    let cancelled = false;

    const detectFaces = async () => {
      if (cancelled) return;
      const video = videoRef.current;
      if (!video || video.readyState < 2) {
        requestRef.current = window.setTimeout(detectFaces, 150);
        return;
      }

      try {
        const predictions = await model.estimateFaces(video, false, false);
        if (cancelled) return;
        const hasFace = predictions.some((pred: any) => {
          const prob = pred.probability ? pred.probability[0] : 0;
          const width = pred.bottomRight[0] - pred.topLeft[0];
          const height = pred.bottomRight[1] - pred.topLeft[1];
          return prob > 0.90 && width > 20 && height > 20;
        });

        if (hasFace) {
          missingFramesRef.current = 0;
          setFaceDetected(true);
          onPresenceChange(true);
        } else {
          missingFramesRef.current++;
          if (missingFramesRef.current > 1) {
            setFaceDetected(false);
            onPresenceChange(false);
          }
        }
      } catch {
        // Keep polling on transient frame errors
      }

      if (!cancelled) {
        requestRef.current = window.setTimeout(detectFaces, 1200);
      }
    };

    detectFaces();
    return () => {
      cancelled = true;
      if (requestRef.current) window.clearTimeout(requestRef.current);
    };
  }, [isEnabled, model, streamReady]);

  return (
    <div className="relative rounded-sm overflow-hidden border border-white/10 bg-black/20 h-full w-full group">
      {error ? (
        <div className="w-full h-full flex flex-col items-center justify-center bg-red-950/20 p-4 text-center">
          <ShieldAlert className="text-red-400 mb-2" size={24} />
          <p className="text-[10px] text-red-400 font-mono font-bold leading-tight">{error}</p>
        </div>
      ) : !isEnabled ? (
        <div className="w-full h-full flex flex-col items-center justify-center bg-transparent">
          <div className="w-8 h-8 rounded-full border border-white/10 flex items-center justify-center mb-2">
            <div className="w-1 h-1 rounded-full bg-zinc-600" />
          </div>
          <span className="text-[10px] font-bold tracking-[0.2em] text-zinc-500 uppercase">Camera Disabled</span>
        </div>
      ) : (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          style={{ filter: 'grayscale(100%) contrast(1.15)' }}
          className="w-full h-full object-cover"
        />
      )}

      {isEnabled && !error && (
        <div className="absolute inset-0 pointer-events-none">
          <div className={`absolute inset-4 border transition-all duration-500 ${faceDetected ? 'border-white/40' : 'border-red-500/20'}`}>
            <div className={`absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 ${faceDetected ? 'border-white' : 'border-red-500'}`} />
            <div className={`absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 ${faceDetected ? 'border-white' : 'border-red-500'}`} />
            <div className={`absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 ${faceDetected ? 'border-white' : 'border-red-500'}`} />
            <div className={`absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 ${faceDetected ? 'border-white' : 'border-red-500'}`} />
          </div>

          <div className="absolute top-6 right-6 z-50">
            <div className={`px-3 py-1 border text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 backdrop-blur-sm ${faceDetected ? 'bg-black/50 text-white border-white/60' : 'bg-black/50 text-red-500 border-red-500 shadow-[0_0_10px_rgba(239,68,68,0.2)]'}`}>
              <Target size={14} className={faceDetected ? 'text-white' : 'text-red-500'} />
              {faceDetected ? 'LOCKED' : 'SEARCHING...'}
            </div>
          </div>

          <div className="absolute bottom-2 left-2 flex flex-col gap-1 items-start pointer-events-none z-50">
            <span className="text-[8px] font-mono text-white/50 bg-black/50 px-1">
              FRAMES_LOST: {missingFramesRef.current}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};