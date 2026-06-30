import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { classeService } from '../services/classeService';
import Spinner from '../components/ui/Spinner';

const TeacherClasses = () => {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    const fetch = async () => {
      try {
        const res = await classeService.getMyClasses();
        setClasses(res.data.items || []);
      } catch {
        console.error('Failed to load classes');
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, []);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Mes Classes</h1>
      {classes.length === 0 ? (
        <p className="text-gray-500">Aucune classe trouvée.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {classes.map((c) => (
            <button
              key={c.id}
              onClick={() => navigate(`/teacher/session/${c.id}`)}
              className="bg-white rounded-xl shadow-sm border p-6 text-left hover:shadow-md hover:border-primary-300 transition-all"
            >
              <h2 className="text-lg font-semibold text-gray-800">{c.name}</h2>
              {c.description && (
                <p className="text-sm text-gray-500 mt-1">{c.description}</p>
              )}
              <p className="text-xs text-gray-400 mt-3">
                {c.student_count ?? 0} élèves
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default TeacherClasses;
