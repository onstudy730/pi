import React, { useEffect, useState, useCallback } from 'react';
import { sessionService } from '../services/sessionService';
import { classeService } from '../services/classeService';
import { faceService } from '../services/faceService';
import FaceTracker from '../components/FaceTracker';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';

const StudentClass = () => {
  const [classes, setClasses] = useState([]);
  const [selectedClass, setSelectedClass] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [step, setStep] = useState('classes');
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [locationStatus, setLocationStatus] = useState(null);

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await classeService.getEnrolledClasses();
        setClasses(res.data.items || []);
      } catch {
        setError('Erreur chargement');
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  const getLocation = useCallback(() => {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve(null),
        { timeout: 10000 },
      );
    });
  }, []);

  const handleSelectClass = async (c) => {
    setSelectedClass(c);
    setError(null);
    setSuccess(null);
    try {
      const res = await sessionService.getActive(c.id);
      setSession(res.data);
      setStep('ready');
    } catch {
      setError('Aucune séance active. Attendez que le professeur démarre.');
      setStep('classes');
    }
  };

  const handlePresent = () => {
    setStep('camera');
    setError(null);
  };

  const handleCapture = async (blob) => {
    setChecking(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', blob, 'capture.jpg');
      await faceService.recognize(formData);

      const loc = await getLocation();

      if (loc && session.teacher_lat != null && session.teacher_lng != null) {
        const compareRes = await sessionService.compareLocation(
          session.id, loc.lat, loc.lng
        );
        if (!compareRes.data.within_range) {
          setLocationStatus({
            inRange: false,
            distance: compareRes.data.distance_meters,
            max: compareRes.data.max_distance_meters,
          });
          const dist = compareRes.data.distance_meters?.toFixed(0);
          setError(`Trop loin (${dist}m). Rapprochez-vous (max ${compareRes.data.max_distance_meters}m).`);
          setChecking(false);
          setStep('ready');
          return;
        }
        setLocationStatus({ inRange: true, distance: compareRes.data.distance_meters });
      }

      await sessionService.studentCheckIn({
        session_id: session.id,
        latitude: loc?.lat || null,
        longitude: loc?.lng || null,
      });
      setSuccess('Présence pointée avec succès !');
      setStep('done');
    } catch (err) {
      setError(err.response?.data?.detail || err.message || 'Erreur');
      setStep('ready');
    } finally {
      setChecking(false);
    }
  };

  if (loading) return <Spinner />;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Ma Présence</h1>

      {step === 'classes' && (
        <div className="space-y-4">
          <p className="text-gray-600">Sélectionnez votre classe:</p>
          {classes.length === 0 ? (
            <p className="text-gray-500">Aucune classe.</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {classes.map((c) => (
                <button
                  key={c.id}
                  onClick={() => handleSelectClass(c)}
                  className="bg-white rounded-xl shadow-sm border p-6 text-left hover:shadow-md hover:border-primary-300 transition-all"
                >
                  <h2 className="text-lg font-semibold text-gray-800">{c.name}</h2>
                  {c.description && (
                    <p className="text-sm text-gray-500 mt-1">{c.description}</p>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {step === 'ready' && selectedClass && session && (
        <div className="space-y-6 text-center">
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <h2 className="text-xl font-semibold text-gray-800">{selectedClass.name}</h2>
            <p className="text-sm text-gray-500 mt-1">
              Professeur: {session.teacher_name || 'N/A'}
            </p>
            <p className="text-sm text-gray-500">
              Démarré à: {new Date(session.start_time).toLocaleTimeString()}
            </p>
          </div>
          <Button size="lg" onClick={handlePresent}>
            Pointer ma présence
          </Button>
          <button
            onClick={() => { setStep('classes'); setSelectedClass(null); }}
            className="text-sm text-primary-600 hover:underline block mx-auto"
          >
            Changer de classe
          </button>
        </div>
      )}

      {step === 'camera' && (
        <div className="space-y-4 text-center">
          <p className="text-gray-600">Prenez une photo pour confirmer votre présence</p>
          <FaceTracker onCapture={handleCapture} onError={setError} />
          {checking && <p className="text-gray-500">Vérification en cours...</p>}
        </div>
      )}

      {step === 'done' && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-8 text-center space-y-3">
          <div className="text-4xl text-green-600">&#10003;</div>
          <p className="text-xl font-semibold text-green-800">{success}</p>
          {locationStatus?.inRange && (
            <p className="text-sm text-green-600">
              Distance: {locationStatus.distance?.toFixed(0)}m du professeur
            </p>
          )}
          <Button onClick={() => { setStep('classes'); setSelectedClass(null); setSession(null); setSuccess(null); }}>
            Retour
          </Button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
      )}
    </div>
  );
};

export default StudentClass;
