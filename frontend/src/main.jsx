import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './main.css'
import Home from './Pages/Home/index.jsx'
import Project from './Pages/Projects/projects.jsx'
import CV from './Pages/CV/cv.jsx'
import { BrowserRouter, Routes, Route } from 'react-router-dom'

function MainRouter() {
  return <>
    <StrictMode>
      <BrowserRouter>
        <Routes>
          <Route index element={<Home />} />
          <Route path="/projects/:id?" element={<Project />} />
          <Route path="cv" element={<CV />} />
        </Routes>
      </BrowserRouter>
    </StrictMode>
  </>
}

createRoot(document.getElementById('root')).render(<MainRouter />);