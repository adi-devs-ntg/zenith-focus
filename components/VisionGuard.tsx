import React, { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import * as blazeface from '@tensorflow-models/blazeface';
import { Loader2, Scan, Target, ShieldAlert } from 'lucide-react';

interface VisionGuardProps {
  isActive: boolean;
  onPresenceChange: (isPresent: boolean) => void;
  isEnabled: boolean;
}

export const VisionGuard: React.FC<VisionGuardProps> = ({ isActive, onPresenceChange, isEnabled }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [model, setModel] = useState<any>(null);
  const [faceDetected, setFaceDetected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef<number>(0);
  const missingFramesRef = useRef<number>(0);

  useEffect(() => {
    const loadModel = async () => {
      try {
        console.log("VisionGuard: Loading TensorFlow backend...");
        await tf.ready();
        console.log("VisionGuard: TensorFlow ready. Loading Blazeface...");
        // Use local model files to ensure offline capability and no CORS issues
        const modelUrl = '/models/blazeface/model.json';
        const loadedModel = await blazeface.load({ modelUrl });
        console.log("VisionGuard: Blazeface loaded successfully.");
        setModel(loadedModel);
      } catch (err) {
        console.error("VisionGuard: Model Load Error:", err);
        setError(`Model Error: ${err instanceof Error ? err.message : String(err)}`);
      }
    };
    if (isEnabled) {
      setError(null);
      loadModel();
    }
  }, [isEnabled]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    const startCamera = async () => {
      try {
        console.log("VisionGuard: Requesting camera access...");
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 } });
        console.log("VisionGuard: Camera access granted.");
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadeddata = () => {
            console.log("VisionGuard: Video data loaded, starting detection.");
            detectFaces();
          };
        }
      } catch (err) {
        console.error("VisionGuard: Camera Error:", err);
        setError(`Camera Error: ${err instanceof Error ? err.message : String(err)}`);
      }
    };
    if (isEnabled && model) startCamera();
    return () => { 
      if (stream) stream.getTracks().forEach(t => t.stop()); 
      if (requestRef.current) clearTimeout(requestRef.current);
    };
  }, [isEnabled, model]);

  const detectFaces = async () => {
    if (!videoRef.current || !model || videoRef.current.readyState !== 4) {
      requestRef.current = requestAnimationFrame(detectFaces);
      return;
    }



    try {
      const predictions = await model.estimateFaces(videoRef.current, false, false);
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
        // Hysteresis: Only unlock if face missing for several frames to prevent flickering
        if (missingFramesRef.current > 1) {
          setFaceDetected(false);
          onPresenceChange(false);
        }
      }
    } catch (e) {
      // If detection crashes, keep going
    }
    
    // Throttle: Check every 500ms instead of every frame
    requestRef.current = window.setTimeout(detectFaces, 500);
  };

  return (
    <div className="relative rounded-sm overflow-hidden border border-[#222] bg-black h-full w-full group">
      {error ? (
        <div className="w-full h-full flex flex-col items-center justify-center bg-red-900/20 p-4 text-center">
          <ShieldAlert className="text-red-500 mb-2" size={24} />
          <p className="text-[10px] text-red-400 font-mono font-bold leading-tight">{error}</p>
        </div>
      ) : !isEnabled ? (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#050505]">
          <div className="w-8 h-8 rounded-full border border-gray-800 flex items-center justify-center mb-2">
            <div className="w-1 h-1 rounded-full bg-gray-800" />
          </div>
          <span className="text-[10px] font-bold tracking-[0.2em] text-gray-700 uppercase">Camera Disabled</span>
        </div>
      ) : (
        <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover grayscale brightness-50 contrast-125" />
      )}

      <div className="absolute inset-0 pointer-events-none">
        <div className={`absolute inset-4 border transition-all duration-500 ${faceDetected ? 'border-neon/40' : 'border-red-500/20'}`}>
          <div className={`absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 ${faceDetected ? 'border-neon' : 'border-red-500'}`} />
          <div className={`absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 ${faceDetected ? 'border-neon' : 'border-red-500'}`} />
          <div className={`absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 ${faceDetected ? 'border-neon' : 'border-red-500'}`} />
          <div className={`absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 ${faceDetected ? 'border-neon' : 'border-red-500'}`} />
        </div>



        <div className="absolute top-6 right-6 z-50">
          <div className={`px-3 py-1 border text-[10px] font-bold uppercase tracking-widest flex items-center gap-2 backdrop-blur-sm ${faceDetected ? 'bg-black/50 text-white border-neon shadow-[0_0_10px_rgba(204,255,0,0.2)]' : 'bg-black/50 text-red-500 border-red-500 shadow-[0_0_10px_rgba(239,68,68,0.2)]'}`}>
            <Target size={14} className={faceDetected ? 'text-neon' : 'text-red-500'} />
            {faceDetected ? 'LOCKED' : 'SEARCHING...'}
          </div>
        </div>

        <div className="absolute bottom-2 left-2 flex flex-col gap-1 items-start pointer-events-none z-50">
          <span className="text-[8px] font-mono text-white/50 bg-black/50 px-1">
            FRAMES_LOST: {missingFramesRef.current}
          </span>
        </div>
      </div>
    </div>
  );
};