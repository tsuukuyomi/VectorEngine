import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import './Gallery.css';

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
    <div className="gallery-shell">
      <div className="gallery-header">
        <h1 className="gallery-title">Галерея проектов</h1>
        <button onClick={addProject} className="gallery-create-button">
          + Новый проект
        </button>
      </div>

      <div className="gallery-list">
        {projects.map((project) => (
          <Link
            key={project.id}
            to={`/editor/${project.id}`}
            state={{ projectName: project.name }}
            className="gallery-project-link"
          >
            <motion.div
              whileHover={{ scale: 1.03, y: -5 }}
              transition={{ type: 'spring', stiffness: 300 }}
              className="gallery-project-card"
            >
              <h2 className="gallery-project-name">{project.name}</h2>
              <p className="gallery-project-date">Создан: {project.date}</p>
            </motion.div>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default Gallery;