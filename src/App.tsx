import "./App.css";
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import Gallery from './screens/Gallery';
import Editor from './screens/Editor';

function App() {
    return (
        <BrowserRouter>
            <div className="min-h-screen bg-slate-950 text-white">

                {/* Хедер, видимый на всех страницах */}

                <header className="border-b border-slate-800">
                  <nav className="container mx-auto px-4 py-4 flex items-center justify-between">

                     <Link to="/" className="text-2xl font-bold text-white hover:text-blue-400 transition">
                      VectorEditor
                    </Link>

                    {/* Навигационные ссылки */}
                    <ul className="flex space-x-6">

                      <li><Link to="/" className="hover:text-blue-400 transition">
                          Галерея
                        </Link></li>

                      {/* Можно добавить другие пункты меню, например:
                      <li>
                        <Link to="/about">О проекте</Link>
                      </li>
                      */}
                    </ul>

                      {/* При необходимости можно добавить другие ссылки */}
                  </nav></header>

                  {/* Объявление маршрутов */}
                  <Routes>
                      
                      <Route path="/" element={<Gallery />} />
                      <Route path="/editor/:id" element={<Editor />} />
                  </Routes>
            </div>
        </BrowserRouter>
    );
}

export default App;
