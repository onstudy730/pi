import React, { useEffect, useRef, useState, useCallback } from 'react';
import Button from './ui/Button';

const FaceTracker = ({ onCapture, onError, autoCapture = false }) => {
  const videoRef = useRef(null);
  const overlayRef = useRef(null);
  const streamRef = useRef(null);
  const animFrameRef = useRef(null);

  const [cameraStarted, setCameraStarted] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [facePosition, setFacePosition] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState(null);
  const [detectorSupported, setDetectorSupported] = useState(true);
  const [countdown, setCountdown] = useState(null);

  useEffect(() => {
    if (!('FaceDetector' in window)) {
      setDetectorSupported(false);
    }
    return () => stopCamera();
  }, []);

  const startCamera = useCallback(async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraStarted(true);
      if (detectorSupported) {
        startFaceDetection();
      }
    } catch (err) {
      const msg = err.name === 'NotAllowedError'
        ? 'Accès à la caméra refusé. Autorisez l\'accès dans les paramètres du navigateur.'
        : err.name === 'NotFoundError'
        ? 'Aucune caméra trouvée.'
        : err.name === 'NotReadableError'
        ? 'Caméra utilisée par une autre application.'
        : 'Erreur: ' + (err.message || '');
      setError(msg);
      if (onError) onError(msg);
    }
  }, [detectorSupported]);

  const stopCamera = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraStarted(false);
    setFaceDetected(false);
  }, []);

  const startFaceDetection = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;

    let detector;
    try {
      detector = await new FaceDetector({ fastMode: true, maxDetectedFaces: 1 });
    } catch {
      setDetectorSupported(false);
      return;
    }

    const detect = async () => {
      if (!video || video.readyState < 2) {
        animFrameRef.current = requestAnimationFrame(detect);
        return;
      }
      try {
        const faces = await detector.detect(video);
        const overlay = overlayRef.current;
        if (faces.length > 0 && overlay) {
          const face = faces[0].boundingBox;
          const videoW = video.videoWidth || 640;
          const videoH = video.videoHeight || 480;
          const rect = video.getBoundingClientRect();
          const scaleX = rect.width / videoW;
          const scaleY = rect.height / videoH;

          const x = face.x * scaleX + rect.left;
          const y = face.y * scaleY + rect.top;
          const w = face.width * scaleX;
          const h = face.height * scaleY;

          setFacePosition({ x, y, w, h });
          setFaceDetected(true);
        } else {
          setFaceDetected(false);
        }
      } catch {
        setFaceDetected(false);
      }
      animFrameRef.current = requestAnimationFrame(detect);
    };
    animFrameRef.current = requestAnimationFrame(detect);
  }, []);

  const handleCapture = useCallback(async () => {
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    if (!video) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9)
    );
    if (onCapture) onCapture(blob);
  }, [onCapture]);

  const handleCaptureWithCountdown = useCallback(() => {
    setCountdown(3);
    const interval = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setCapturing(true);
          setTimeout(() => {
            handleCapture();
            setCapturing(false);
            setCountdown(null);
          }, 300);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, [handleCapture]);

  const videoWidth = 320;
  const videoHeight = 320;
  const circleSize = videoWidth;

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="relative"
        style={{ width: circleSize, height: circleSize }}
      >
        {!cameraStarted ? (
          <div className="w-full h-full rounded-full bg-gray-200 flex items-center justify-center">
            <Button onClick={startCamera}>Démarrer la caméra</Button>
          </div>
        ) : (
          <>
            <video
              ref={videoRef}
              autoPlay
              muted
              playsInline
              className="absolute inset-0 w-full h-full object-cover rounded-full"
              style={{ transform: 'scaleX(-1)' }}
            />

            {detectorSupported && (
              <svg
                ref={overlayRef}
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox={`0 0 ${circleSize} ${circleSize}`}
              >
                <defs>
                  <clipPath id="circleClip">
                    <circle cx={circleSize / 2} cy={circleSize / 2} r={circleSize / 2} />
                  </clipPath>
                </defs>
                {faceDetected && (
                  <ellipse
                    cx={circleSize / 2}
                    cy={circleSize / 2}
                    rx={circleSize * 0.35}
                    ry={circleSize * 0.45}
                    fill="none"
                    stroke={faceDetected ? '#22c55e' : '#ef4444'}
                    strokeWidth="3"
                    strokeDasharray="8 4"
                    className="animate-pulse"
                    opacity="0.8"
                  />
                )}
              </svg>
            )}

            {!detectorSupported && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div
                  className="rounded-full border-2 border-dashed border-white/60"
                  style={{ width: circleSize * 0.7, height: circleSize * 0.9 }}
                />
              </div>
            )}

            {countdown !== null && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full">
                <span className="text-6xl font-bold text-white animate-bounce">
                  {countdown}
                </span>
              </div>
            )}

            {capturing && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full">
                <div className="w-12 h-12 border-4 border-white border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </>
        )}
      </div>

      {cameraStarted && (
        <div className="flex gap-3">
          <Button
            onClick={handleCaptureWithCountdown}
            loading={capturing}
            disabled={capturing}
          >
            {countdown !== null ? `Prêt dans ${countdown}...` : 'Prendre la photo'}
          </Button>
          <Button variant="secondary" onClick={stopCamera}>
            Arrêter
          </Button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 text-red-700 px-4 py-2 rounded-lg text-sm max-w-sm text-center">
          {error}
        </div>
      )}

      {cameraStarted && !detectorSupported && (
        <p className="text-xs text-gray-400 text-center">Positionnez votre visage dans le cadre</p>
      )}
      {cameraStarted && detectorSupported && (
        <p className="text-xs text-gray-400 text-center">
          {faceDetected ? 'Visage détecté' : 'Placez votre visage face à la caméra'}
        </p>
      )}
    </div>
  );
};

export default FaceTracker;
