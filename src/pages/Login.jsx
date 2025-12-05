import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import './Login.css'

function Login() {
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(false)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const IMGlogo = '/images/logo_tp_black.png'
  const navigate = useNavigate()

  // ---------------------------
  //        LOGIN LOGIC
  // ---------------------------
  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setError(error.message)
      setLoading(false)
      return
    }

    try {
      // Get the authenticated user from the login response
      const user = data?.user

      if (!user) {
        setError('Unable to load user information after login.')
        setLoading(false)
        return
      }

      // Fetch the user's profile to determine their role
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

      if (profileError) {
        // If no profile row is found, fall back to the volunteer dashboard
        navigate('/dashboard')
        setLoading(false)
        return
      }

      const role = profile?.role

      if (role === 'victim') {
        navigate('/victim-dashboard')
      } else {
        // Default to volunteer dashboard
        navigate('/dashboard')
      }
    } catch (err) {
      console.error('Error fetching profile after login:', err)
      // If something goes wrong, still let the user in and send to generic dashboard
      navigate('/dashboard')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="login-page">
      {/* Header */}
      <header className="login-header">
        <Link to="/">
          <img src={IMGlogo} alt="ResQHub Logo" className="login-logo" />
        </Link>
      </header>

      {/* Main Content */}
      <main className="login-main">
        <div className="login-card">
          {/* Logo and Tagline */}
          <div className="login-card-header">
            <img src={IMGlogo} alt="ResQHub Logo" className="login-card-logo" />
            <p className="login-tagline">Empowering Communities in Times of Crisis</p>
          </div>

          {/* Title */}
          <h1 className="login-title">Login to Your Account</h1>

          {/* Form */}
          <form className="login-form" onSubmit={handleLogin}>
            {/* Email Input */}
            <div className="form-group">
              <label className="form-label">Email</label>
              <input
                type="email"
                className="form-input"
                placeholder="username@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            {/* Password Input */}
            <div className="form-group">
              <label className="form-label">Password</label>
              <div className="password-input-wrapper">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                      <line x1="1" y1="1" x2="23" y2="23"></line>
                    </svg>
                  ) : (
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                      <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && <p className="error-text">{error}</p>}

            {/* Remember Me and Forgot Password */}
            <div className="form-row">
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Remember me</span>
              </label>
              <Link to="/forgot-password" className="forgot-password-link">Forgot Password?</Link>
            </div>

            {/* Sign In Button */}
            <button type="submit" className="login-submit-btn" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign in'}
            </button>

            {/* Sign Up Link */}
            <p className="signup-prompt">
              Don't have an account yet? <Link to="/signup" className="signup-link">Sign Up</Link>
            </p>
          </form>
        </div>
      </main>

      {/* Footer */}
      <footer className="login-footer">
        <p>© 2025 ResQHub. All rights reserved.</p>
      </footer>
    </div>
  )
}

export default Login
