import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './main.css'
import Home from './Pages/Home/index.jsx'
import Project from './Pages/Projects/projects.jsx'
import CV from './Pages/CV/cv.jsx'
import Contact from './Pages/Contact/contact.jsx'
import { BrowserRouter, Routes, Route } from 'react-router-dom'

function MainRouter() {
  return <div className='gradiant'>
    <StrictMode>
      <BrowserRouter>
        <Routes>
          <Route index element={<Home />} />
          <Route path="projects" element={<Project />} />
          <Route path="cv" element={<CV />} />
          <Route path="contact" element={<Contact />} />
        </Routes>
      </BrowserRouter>
    </StrictMode>
  </div>
}

createRoot(document.getElementById('root')).render(<MainRouter />);