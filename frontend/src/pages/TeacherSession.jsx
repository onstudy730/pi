import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { sessionService } from '../services/sessionService';
import { classeService } from '../services/classeService';
import { faceService } from '../services/faceService';
import FaceTracker from '../components/FaceTracker';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';

const TeacherSession = () => {
  const { classId } = useParams();
  const navigate = useNavigate();

  const [classe, setClasse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);
  const [location, setLocation] = useState(null);
  const [locationError, setLocationError] = useState(null);
  const [step, setStep] = useState('class');
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await classeService.getById(classId);
        setClasse(res.data);
      } catch {
        setError('Classe introuvable');
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [classId]);

  const getLocation = useCallback(() => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        setLocationError('Géolocalisation non disponible');
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const loc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setLocation(loc);
          resolve(loc);
        },
        () => {
          setLocationError('Impossible d\'obtenir votre position');
          resolve(null);
        },
        { timeout: 10000 },
      );
    });
  }, []);

  const handleCapture = async (blob) => {
    setCapturing(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', blob, 'capture.jpg');
      await faceService.recognize(formData);

      const loc = await getLocation();

      const res = await sessionService.create({
        class_id: classId,
        teacher_lat: loc?.lat || null,
        teacher_lng: loc?.lng || null,
      });
      setSession(res.data);
      setStep('session');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Erreur lors de la capture');
    } finally {
      setCapturing(false);
    }
  };

  const handleEndSession = async () => {
    try {
      await sessionService.endSession(session.id);
      navigate('/teacher/classes');
    } catch {
      setError('Erreur lors de la fermeture');
    }
  };

  if (loading) return <Spinner />;
  if (error && !classe) return <div className="text-red-600 p-6">{error}</div>;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate('/teacher/classes')} className="text-gray-500 hover:text-gray-700">
          &larr; Retour
        </button>
        <h1 className="text-2xl font-bold text-gray-800">{classe?.name}</h1>
      </div>

      {step === 'class' && (
        <div className="space-y-4 text-center">
          <p className="text-gray-600">
            Lancez une séance de pointage. Prenez une photo et votre position sera enregistrée.
          </p>
          <Button size="lg" onClick={() => setStep('camera')}>
            Démarrer le pointage
          </Button>
        </div>
      )}

      {step === 'camera' && (
        <div className="space-y-4 text-center">
          <p className="text-gray-600">Prenez une photo pour démarrer la séance</p>
          <FaceTracker onCapture={handleCapture} onError={setError} />
          {capturing && <p className="text-gray-500">Création de la séance...</p>}
        </div>
      )}

      {step === 'session' && session && (
        <div className="bg-white rounded-xl shadow-sm border p-6 space-y-4">
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
            <p className="text-lg font-semibold text-green-800">Séance démarrée</p>
            <p className="text-sm text-green-600 mt-1">
              Les étudiants peuvent pointer leur présence
            </p>
          </div>
          <div className="text-sm text-gray-600 space-y-1">
            <p><strong>Date:</strong> {new Date(session.start_time).toLocaleDateString()}</p>
            <p><strong>Début:</strong> {new Date(session.start_time).toLocaleTimeString()}</p>
            {location && (
              <p><strong>Position:</strong> {location.lat.toFixed(4)}, {location.lng.toFixed(4)}</p>
            )}
          </div>
          {locationError && (
            <p className="text-sm text-yellow-600">{locationError}</p>
          )}
          <div className="flex justify-center">
            <Button variant="danger" onClick={handleEndSession}>
              Terminer la séance
            </Button>
          </div>
        </div>
      )}

      {error && (
        <div className="bg-red-50 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
      )}
    </div>
  );
};

export default TeacherSession;
