import { useParams, Link, useLocation } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Save, MousePointer, Square, Circle } from 'lucide-react';
import { RasterRenderer, LineAlg, hexToRGBA } from '../lib/raster/RasterRenderer';

interface Project {
  id: string;
  name: string;
  date: string;
}

const STORAGE_KEY = 'raster-projects';

const Editor = () => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const [projectName, setProjectName] = useState<string>('Проект');

  // Получаем имя проекта из state или localStorage
  useEffect(() => {
    const nameFromState = (location.state as any)?.projectName;
    if (nameFromState) {
      setProjectName(nameFromState);
    } else if (id) {
      // Ищем проект в localStorage
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        try {
          const projects: Project[] = JSON.parse(saved);
          const project = projects.find(p => p.id === id);
          if (project) {
            setProjectName(project.name);
          } else {
            setProjectName(`Проект ${id}`);
          }
        } catch (e) {
          setProjectName(`Проект ${id}`);
        }
      } else {
        setProjectName(`Проект ${id}`);
      }
    }
  }, [id, location.state]);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<RasterRenderer | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [lineAlg, setLineAlg] = useState<LineAlg>('bresenham');

  // Обновляем алгоритм в renderer
  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.setLineAlgorithm(lineAlg);
    }
  }, [lineAlg]);

  // Инициализируем renderer и запускаем отрисовку
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

      // Устанавливаем размер холста
      canvas.width = 1200;
      canvas.height = 700;

      const renderer = new RasterRenderer(canvas);
    renderer.setLineAlgorithm(lineAlg);
    rendererRef.current = renderer;

    // Наблюдаем за изменением размера контейнера
    const ro = new ResizeObserver(() => {
      renderer.resize();
    });

    if (containerRef.current) {
      ro.observe(containerRef.current);
    }

    let raf = 0;

    const frame = () => {
      const r = rendererRef.current;
      if (r) {
        r.beginFrame(true);

        // Цвета
        const red = hexToRGBA('#FF0000', 255);
        const green = hexToRGBA('#00FF00', 255);
        const blue = hexToRGBA('#0000FF', 255);
        const black = hexToRGBA('#000000', 255);
        const semiRed = hexToRGBA('#FF0000', 128);

        // (ТЕСТ 0 удалён — итоговые 7 фигур отображаются ниже)

        // === ТЕСТ 1: Красный многоугольник ===
        const tri = [
          { x: 100, y: 250 },
          { x: 280, y: 250 },
          { x: 190, y: 380 },
        ];
        r.fillPolygon(tri, red);
        r.strokePolygon(tri, black, 2);

        // === ТЕСТ 2: Зеленый круг ===
        r.fillCircle(400, 300, 50, green);
        r.fillCircle(400, 300, 30, hexToRGBA('#FFFFFF', 255));

        // === ТЕСТ 3: Синий квадрат ===
        const quad = [
          { x: 550, y: 250 },
          { x: 700, y: 250 },
          { x: 700, y: 400 },
          { x: 550, y: 400 },
        ];
        r.fillPolygon(quad, blue);
        r.strokePolygon(quad, black, 1);
        // Диагонали с текущим алгоритмом
        r.drawLine(550, 250, 700, 400, hexToRGBA('#FFFF00', 255));
        r.drawLine(700, 250, 550, 400, hexToRGBA('#FFFF00', 255));

        // === ТЕСТ 4: Полупрозрачный красный на синем ===
        r.fillCircle(625, 300, 40, semiRed);

        // === ТЕСТ 5: Линии с переключаемым алгоритмом ===
        const lineColor = hexToRGBA('#FF00FF', 255);
        r.drawLine(50, 450, 250, 550, lineColor);
        r.drawLine(300, 450, 500, 550, lineColor);

        // === ТЕСТ 6: Толстая ломаная ===
        const polyline = [
          { x: 550, y: 460 },
          { x: 650, y: 440 },
          { x: 700, y: 510 },
        ];
        r.strokePolygon(polyline, hexToRGBA('#00FFFF', 255), 5);

        // === ТЕСТ 7: Круги разных размеров ===
        const orange = hexToRGBA('#FFA500', 255);
        for (let i = 1; i <= 3; i++) {
          const radius = i * 12;
          r.fillCircle(150 + i * 60, 550, radius, orange);
        }

        r.commit();
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="h-screen flex flex-col bg-slate-50">
      {/* Верхняя панель (Toolbar) */}
      <header className="h-14 border-b bg-white flex items-center px-4 justify-between shrink-0">
        <div className="flex items-center gap-4">
          <Link
            to="/"
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Назад"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <span className="font-medium">{projectName}</span>
        </div>
        <button className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
          <Save className="w-4 h-4" />
          Сохранить
        </button>
      </header>

      {/* Основная область */}
      <div className="flex flex-1 overflow-hidden">
        {/* Левая панель (инструменты) */}
        <aside className="w-16 border-r bg-white flex flex-col items-center py-4 gap-4 shrink-0">
          <button className="p-2 hover:bg-slate-100 rounded-lg transition-colors" title="Выбор">
            <MousePointer className="w-5 h-5" />
          </button>
          <button className="p-2 hover:bg-slate-100 rounded-lg transition-colors" title="Квадрат">
            <Square className="w-5 h-5" />
          </button>
          <button className="p-2 hover:bg-slate-100 rounded-lg transition-colors" title="Круг">
            <Circle className="w-5 h-5" />
          </button>
        </aside>

        {/* Центральный холст */}
        <main ref={containerRef} className="flex-1 bg-slate-100 flex items-center justify-center p-4 overflow-auto">
          <canvas
            ref={canvasRef}
            className="block bg-white shadow-xl rounded-lg border border-slate-200"
            style={{ minWidth: '800px', minHeight: '600px' }}
          />
        </main>

        {/* Правая панель (свойства) */}
        <aside className="w-72 border-l bg-white p-4 shrink-0 overflow-y-auto">
          <h3 className="font-medium text-sm text-slate-600 mb-4">Свойства проекта</h3>

          <div className="space-y-4">
            {/* Алгоритм линий */}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-2">
                Алгоритм отрисовки линий
              </label>
              <select
                value={lineAlg}
                onChange={(e) => setLineAlg(e.target.value as LineAlg)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="bresenham">Брезенхем (быстро)</option>
                <option value="wu">Ву - антиалиасинг (качество)</option>
              </select>
              <p className="text-xs text-slate-500 mt-2">
                {lineAlg === 'bresenham'
                  ? 'Четкие линии с ступенчатым эффектом'
                  : 'Мягкие сглаженные линии без артефактов'}
              </p>
            </div>

            {/* Информация */}
            <div className="pt-4 border-t">
              <h4 className="text-xs font-medium text-slate-700 mb-2">Информация</h4>
              <div className="text-xs text-slate-600 space-y-1">
                <p>
                  <strong>DPR:</strong> {window.devicePixelRatio.toFixed(2)}
                </p>
                <p>
                  <strong>Алгоритм:</strong> {lineAlg === 'bresenham' ? 'Брезенхем' : 'Ву'}
                </p>
              </div>
            </div>

            {/* Тесты */}
            <div className="pt-4 border-t">
              <h4 className="text-xs font-medium text-slate-700 mb-2">Демонстрационные тесты</h4>
              <ul className="text-xs text-slate-600 space-y-1">
                <li>Красный многоугольник</li>
                <li>Зеленый круг</li>
                <li>Синий квадрат</li>
                <li>Альфа-блендинг (красный на синем)</li>
                <li>Линии</li>
                <li>Толстая ломаная линия</li>
                <li>Круги разных размеров</li>
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default Editor;