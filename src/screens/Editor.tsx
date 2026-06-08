import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Save, MousePointer, Square, Circle } from 'lucide-react';

const Editor = () => {
  const { id } = useParams<{ id: string }>();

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
          <span className="font-medium">Проект: {id || 'без имени'}</span>
        </div>
        <button className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
          <Save className="w-4 h-4" />
          Сохранить
        </button>
      </header>
        
      {/* Основная область (инструменты + холст + свойства) */}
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
        <main className="flex-1 bg-slate-100 flex items-center justify-center p-4">
          <div className="w-[800px] h-[600px] bg-white shadow-xl rounded-lg border border-slate-200">
            {/* Здесь будет отображаться векторный редактор */}
          </div>
        </main>

        {/* Правая панель (свойства) */}
        <aside className="w-64 border-l bg-white p-4 shrink-0">
          <h3 className="font-medium text-sm text-slate-600 mb-4">Свойства</h3>
          <div className="text-sm text-slate-500">
            Здесь будут настройки цвета и размеров
          </div>
        </aside>
      </div>
    </div>
  );
};

export default Editor;