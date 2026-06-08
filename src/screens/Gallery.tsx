import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';

interface Project {
  id: string;
  name: string;
  date: string;
}

const STORAGE_KEY = 'raster-projects';

const Gallery = () => {
  const [projects, setProjects] = useState<Project[]>([]);

  // Загружаем проекты из localStorage при монтировании компонента
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setProjects(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to load projects from localStorage:', e);
      }
    }
  }, []);

  // Сохраняем проекты в localStorage при изменении
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  }, [projects]);

  const addProject = () => {
    const newProject: Project = {
      id: Date.now().toString(),
      name: `Проект ${projects.length + 1}`,
      date: new Date().toLocaleDateString('ru-RU')
    };
    setProjects([...projects, newProject]);
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Галерея проектов</h1>
        <button
          onClick={addProject}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition"
        >
          + Новый проект
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {projects.map((project) => (
          <Link
            key={project.id}
            to={`/editor/${project.id}`}
            state={{ projectName: project.name }}
            className="block"
          >
            <motion.div
              whileHover={{ scale: 1.03, y: -5 }}
              transition={{ type: 'spring', stiffness: 300 }}
              className="bg-slate-800 rounded-lg p-6 shadow-lg border border-slate-700"
            >
              <h2 className="text-xl font-semibold mb-2">{project.name}</h2>
              <p className="text-sm text-slate-400">Создан: {project.date}</p>
            </motion.div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default Gallery;