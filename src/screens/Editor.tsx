import { useParams, Link, useLocation } from 'react-router-dom';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Save, MousePointer, Square, Circle } from 'lucide-react';
import { RasterRenderer, LineAlg, hexToRGBA } from '../lib/raster/RasterRenderer';
import { CubicBezier, Line, Oval, PathBezier, QuadraticBezier, Rect, Triangle, type Shape } from '../lib/shapes';

interface Project {
  id: string;
  name: string;
  date: string;
}

const demoShapes: Shape[] = [
  new Rect(220, 140, {
    transform: { x: 250, y: 190, rotation: -0.18 },
    fillStyle: '#f97316',
    fillOpacity: 0.92,
    strokeStyle: '#111827',
    strokeWidth: 4,
  }),
  Line.fromEndpoints(90, 440, 310, 510, {
    strokeStyle: '#a855f7',
    strokeWidth: 10,
  }),
  new Oval(92, 54, {
    transform: { x: 610, y: 240, rotation: 0.35 },
    fillStyle: '#22c55e',
    fillOpacity: 0.82,
    strokeStyle: '#14532d',
    strokeWidth: 4,
  }),
  new Triangle(
    { x: 850, y: 120 },
    { x: 770, y: 320 },
    { x: 960, y: 320 },
    {
      fillStyle: '#f43f5e',
      fillOpacity: 0.85,
      strokeStyle: '#881337',
      strokeWidth: 4,
    },
  ),
  new QuadraticBezier(
    { x: 90, y: 560 },
    { x: 240, y: 430 },
    { x: 380, y: 560 },
    {
      strokeStyle: '#0ea5e9',
      strokeWidth: 6,
      flatness: 6,
    },
  ),
  new CubicBezier(
    { x: 470, y: 560 },
    { x: 560, y: 400 },
    { x: 690, y: 700 },
    { x: 780, y: 560 },
    {
      strokeStyle: '#8b5cf6',
      strokeWidth: 6,
      flatness: 6,
    },
  ),
  new PathBezier(
    [
      { x: 860, y: 470 },
      { x: 930, y: 410 },
      { x: 1000, y: 470 },
      { x: 1040, y: 560 },
      { x: 980, y: 620 },
      { x: 900, y: 590 },
    ],
    {
      mode: 'catmull',
      closed: true,
      strokeStyle: '#14b8a6',
      strokeWidth: 5,
      flatness: 6,
    },
  ),
];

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
  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(null);
  const selectedShapeIdRef = useRef<string | null>(null);

  useEffect(() => {
    selectedShapeIdRef.current = selectedShapeId;
  }, [selectedShapeId]);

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

    const handleCanvasClick = (event: MouseEvent) => {
      const target = event.currentTarget as HTMLCanvasElement;
      const rect = target.getBoundingClientRect();
      const scaleX = target.width / rect.width;
      const scaleY = target.height / rect.height;
      const px = (event.clientX - rect.left) * scaleX;
      const py = (event.clientY - rect.top) * scaleY;

      for (let index = demoShapes.length - 1; index >= 0; index -= 1) {
        if (demoShapes[index].hitTest(px, py)) {
          setSelectedShapeId(demoShapes[index].id);
          return;
        }
      }

      setSelectedShapeId(null);
    };

    canvas.addEventListener('click', handleCanvasClick);

    const frame = () => {
      const r = rendererRef.current;
      if (r) {
        r.beginFrame(true);

			for (const shape of demoShapes) {
				shape.drawRaster(r);
				if (shape.id === selectedShapeIdRef.current) {
					const highlight = shape.clone();
					highlight.fillOpacity = 0;
					highlight.strokeStyle = '#ef4444';
					highlight.strokeOpacity = 1;
					highlight.strokeWidth = shape.strokeWidth + 4;
					highlight.drawRaster(r);
				}
			}

			r.drawLine(60, 560, 280, 620, hexToRGBA('#1d4ed8', 255));
			r.drawLine(320, 560, 520, 620, hexToRGBA('#1d4ed8', 255));

        r.commit();
      }
      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      canvas.removeEventListener('click', handleCanvasClick);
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
                <p>
                  <strong>Выбрана фигура:</strong> {selectedShapeId ?? 'нет'}
                </p>
              </div>
            </div>

            {/* Тесты */}
            <div className="pt-4 border-t">
              <h4 className="text-xs font-medium text-slate-700 mb-2">Фигуры на холсте</h4>
              <ul className="text-xs text-slate-600 space-y-1">
                <li>Прямоугольник с поворотом</li>
                <li>Линия с hit-test по расстоянию</li>
                <li>Овал с эллиптической проверкой</li>
                <li>Треугольник</li>
                <li>Квадратичная и кубическая кривые Безье</li>
                <li>Составной путь на Catmull-Rom</li>
                <li>Клик по фигуре выделяет ее красной обводкой</li>
              </ul>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default Editor;