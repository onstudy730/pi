import { useState, useRef, useCallback, useEffect } from 'react';
import { faceService } from '../services/faceService';

export const useFaceCamera = ({ autoScan = false, scanIntervalMs = 3000 } = {}) => {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const animFrameRef = useRef(null);
  const scanTimerRef = useRef(null);
  const isScanningRef = useRef(false);
  const resultTimerRef = useRef(null);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [faceDetected, setFaceDetected] = useState(false);

  const startCamera = useCallback(async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' },
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err) {
      const msg =
        err.name === 'NotAllowedError'
          ? 'Camera access denied. Allow camera in browser settings.'
          : err.name === 'NotFoundError'
          ? 'No camera found on this device.'
          : 'Camera error: ' + (err.message || 'Unknown error');
      setError(msg);
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (animFrameRef.current) { cancelAnimationFrame(animFrameRef.current); animFrameRef.current = null; }
    if (scanTimerRef.current) { clearInterval(scanTimerRef.current); scanTimerRef.current = null; }
    if (resultTimerRef.current) { clearTimeout(resultTimerRef.current); resultTimerRef.current = null; }
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
    if (videoRef.current) videoRef.current.srcObject = null;
    setFaceDetected(false);
  }, []);

  // Real-time face detection loop using browser FaceDetector API (Chrome only)
  const startDetection = useCallback(async () => {
    if (!('FaceDetector' in window)) return;
    let detector;
    try { detector = new FaceDetector({ fastMode: true, maxDetectedFaces: 1 }); } catch { return; }

    const loop = async () => {
      const video = videoRef.current;
      if (video && video.readyState >= 2) {
        try {
          const faces = await detector.detect(video);
          setFaceDetected(faces.length > 0);
        } catch { setFaceDetected(false); }
      }
      animFrameRef.current = requestAnimationFrame(loop);
    };
    animFrameRef.current = requestAnimationFrame(loop);
  }, []);

  const captureBlob = useCallback(async () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.readyState < 2) return null;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0);
    return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
  }, []);

  const capture = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const blob = await captureBlob();
      if (!blob) return;
      const fd = new FormData();
      fd.append('file', blob, 'capture.jpg');
      const res = await faceService.recognize(fd);
      setResult(res.data);
      return res.data;
    } catch (err) {
      const msg = err.response?.data?.detail || 'Face recognition failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [captureBlob]);

  // Auto-scan: periodically capture + recognize, keep result visible 10s after last recognition
  useEffect(() => {
    if (!autoScan) return;
    scanTimerRef.current = setInterval(async () => {
      if (isScanningRef.current) return;
      isScanningRef.current = true;
      try {
        const blob = await captureBlob();
        if (!blob) return;
        const fd = new FormData();
        fd.append('file', blob, 'capture.jpg');
        const res = await faceService.recognize(fd);
        if (res.data?.recognized) {
          setResult(res.data);
          if (resultTimerRef.current) clearTimeout(resultTimerRef.current);
          resultTimerRef.current = setTimeout(() => setResult(null), 10000);
        }
      } catch { /* silent — network or no face */ } finally {
        isScanningRef.current = false;
      }
    }, scanIntervalMs);
    return () => { if (scanTimerRef.current) clearInterval(scanTimerRef.current); };
  }, [autoScan, scanIntervalMs, captureBlob]);

  return {
    videoRef, canvasRef,
    result, setResult,
    loading, error, faceDetected,
    startCamera, stopCamera, capture, startDetection, captureBlob,
  };
};
