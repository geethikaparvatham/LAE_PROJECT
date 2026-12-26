import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Dashboard from './pages/Dashboard'
import EquationSolver from './pages/EquationSolver'
import EquationAnalysis from './pages/EquationAnalysis'
import StepByStepSolution from './pages/StepByStepSolution'
import GraphVisualization from './pages/GraphVisualization'
import EquationModelling from './pages/EquationModelling'
import LearningCentre from './pages/LearningCentre'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route element={<Layout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/solver" element={<EquationSolver />} />
        <Route path="/analysis" element={<EquationAnalysis />} />
        <Route path="/steps" element={<StepByStepSolution />} />
        <Route path="/graph" element={<GraphVisualization />} />
        <Route path="/modelling" element={<EquationModelling />} />
        <Route path="/learning" element={<LearningCentre />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
