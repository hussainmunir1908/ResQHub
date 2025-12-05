import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Login from './pages/Login'
import Signup from './pages/Signup'
import Dashboard from './pages/Dashboard'
import AboutUsPage from './pages/AboutUsPage'
import VictimDashboard from './pages/VictimDashboard'
import FullMap from './pages/FullMap'
import Profile from './pages/Profile'
import MyResponses from './pages/MyResponses'

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/victim-dashboard" element={<VictimDashboard />} />
        <Route path="/about" element={<AboutUsPage />} />
        <Route path="/full-map" element={<FullMap />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/my-responses" element={<MyResponses />} />
      </Routes>
    </Router>
  )
}

export default App
