import { Navigate, Route, Routes } from 'react-router-dom'
import { LevelSelect } from './pages/LevelSelect'
import { Puzzle } from './pages/Puzzle'
import './App.css'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LevelSelect />} />
      <Route path="/puzzle/:id" element={<Puzzle />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
