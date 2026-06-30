import React, { useState } from 'react';
import FaceTracker from './FaceTracker';
import { faceService } from '../services/faceService';
import { attendanceService } from '../services/attendanceService';
import { useAuth } from '../hooks/useAuth';
import Button from './ui/Button';

const FaceCamera = ({ onCheckIn }) => {
  const { user } = useAuth();
  const [recognitionResult, setRecognitionResult] = useState(null);
  const [checkinResult, setCheckinResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleCapture = async (blob) => {
    setLoading(true);
    setError(null);
    setRecognitionResult(null);
    setCheckinResult(null);
    try {
      const formData = new FormData();
      formData.append('file', blob, 'capture.jpg');
      const response = await faceService.recognize(formData);
      const data = response.data;
      setRecognitionResult(data);
      if (data.recognized) {
        const checkinResponse = await attendanceService.checkIn(data.user_id, 'FACE');
        setCheckinResult(checkinResponse.data);
        if (onCheckIn) onCheckIn(checkinResponse.data);
      }
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Erreur');
    } finally {
      setLoading(false);
    }
  };

  const handleManualCheckIn = async () => {
    if (!user?.id) return;
    try {
      const response = await attendanceService.checkIn(user.id, 'MANUAL');
      setCheckinResult(response.data);
      if (onCheckIn) onCheckIn(response.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Check-in échoué');
    }
  };

  return (
    <div className="space-y-6">
      <FaceTracker onCapture={handleCapture} onError={setError} />

      {loading && (
        <div className="text-center text-gray-500">Analyse en cours...</div>
      )}

      {error && (
        <div className="bg-red-50 text-red-700 px-4 py-3 rounded-lg text-sm text-center">
          {error}
        </div>
      )}

      {recognitionResult && !loading && (
        <div className={`rounded-xl p-6 text-center ${
          recognitionResult.recognized
            ? 'bg-green-50 border border-green-200'
            : 'bg-yellow-50 border border-yellow-200'
        }`}>
          {recognitionResult.recognized ? (
            <>
              <p className="text-lg font-semibold text-green-800">
                Bienvenue, {recognitionResult.user_name}
              </p>
              <p className="text-sm text-green-600 mt-1">
                Confiance: {((recognitionResult.confidence || 0) * 100).toFixed(1)}%
              </p>
            </>
          ) : (
            <>
              <p className="text-lg text-yellow-800">{recognitionResult.message}</p>
              {user && (
                <Button className="mt-4" onClick={handleManualCheckIn}>
                  Pointer manuellement
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {checkinResult && (
        <div className={`rounded-xl p-4 text-center ${
          checkinResult.error
            ? 'bg-red-50 text-red-700'
            : 'bg-green-50 text-green-700'
        }`}>
          {checkinResult.error || 'Pointage enregistré avec succès !'}
        </div>
      )}
    </div>
  );
};

export default FaceCamera;
