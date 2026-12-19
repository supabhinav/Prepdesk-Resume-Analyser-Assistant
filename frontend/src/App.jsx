import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import Home from './pages/Home'
import Login from './pages/Login'
import Register from './pages/Register'
import NotFound from './pages/NotFound'
import { PageLoader } from './components/ui/Spinner'

const ATSAnalysis = lazy(() => import('./pages/ATSAnalysis'))
const AIChatbot = lazy(() => import('./pages/AIChatbot'))
const Documents = lazy(() => import('./pages/Documents'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const InterviewQuestions = lazy(() => import('./pages/InterviewQuestions'))
const JDUpload = lazy(() => import('./pages/JDUpload'))
const MatchReport = lazy(() => import('./pages/MatchReport'))
const ResumeUpload = lazy(() => import('./pages/ResumeUpload'))

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route
        element={
          <ProtectedRoute>
            <Suspense fallback={<PageLoader />}>
              <Layout />
            </Suspense>
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/resume" element={<ResumeUpload />} />
        <Route path="/jd" element={<JDUpload />} />
        <Route path="/documents" element={<Documents />} />
        <Route path="/ats" element={<ATSAnalysis />} />
        <Route path="/match" element={<MatchReport />} />
        <Route path="/chat" element={<AIChatbot />} />
        <Route path="/interview" element={<InterviewQuestions />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
