import React, { useEffect, useState } from 'react';
import { classeService } from '../services/classeService';
import { enrollmentService } from '../services/enrollmentService';
import Button from '../components/ui/Button';
import Spinner from '../components/ui/Spinner';

const AdminImport = () => {
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await classeService.getAll({ limit: 100 });
        setClasses(res.data.items || []);
      } catch {
        setError('Erreur chargement classes');
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  const handleImport = async () => {
    if (!selectedClassId || !file) {
      setError('Sélectionnez une classe et un fichier');
      return;
    }
    setImporting(true);
    setError(null);
    setResult(null);
    try {
      const res = await enrollmentService.importExcel(selectedClassId, file);
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Erreur lors de l\'import');
    } finally {
      setImporting(false);
    }
  };

  if (loading) return <Spinner />;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Import d'étudiants</h1>
      <p className="text-gray-600">
        Importez un fichier Excel (.xlsx) avec les colonnes: <strong>Email</strong>, <strong>Nom complet</strong>.
        Les étudiants seront créés automatiquement si nécessaire.
      </p>

      <div className="bg-white rounded-xl shadow-sm border p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Classe</label>
          <select
            value={selectedClassId}
            onChange={(e) => setSelectedClassId(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-primary-500 focus:border-primary-500"
          >
            <option value="">Sélectionnez une classe</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.student_count ?? 0} élèves)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Fichier Excel</label>
          <input
            type="file"
            accept=".xlsx,.xls"
            onChange={(e) => setFile(e.target.files[0])}
            className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
          />
        </div>

        <Button onClick={handleImport} loading={importing} disabled={importing || !selectedClassId || !file}>
          Importer
        </Button>
      </div>

      {result && (
        <div className="bg-white rounded-xl shadow-sm border p-6 space-y-2">
          <h2 className="font-semibold text-gray-800">Résultat de l'import</h2>
          <p>Total lignes: {result.total}</p>
          <p className="text-green-600">Créés: {result.created}</p>
          <p className="text-yellow-600">Ignorés: {result.skipped}</p>
          {result.errors?.length > 0 && (
            <div className="mt-2">
              <p className="text-sm font-medium text-red-600">Erreurs:</p>
              <ul className="text-sm text-red-500 list-disc list-inside">
                {result.errors.map((e, i) => <li key={i}>{e}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="bg-red-50 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
      )}
    </div>
  );
};

export default AdminImport;
