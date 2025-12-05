import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import './Signup.css'

function Signup() {
  const [userType, setUserType] = useState('victim')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const IMGlogo = '/images/logo_tp_black.png'

  const handleSignup = async (e) => {
    e.preventDefault()
    setError('')

    if (password !== confirmPassword) {
      setError("Passwords do not match")
      return
    }

    setLoading(true)

    // 1️⃣ Sign up user in Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    })

    if (authError) {
      setError(authError.message)
      setLoading(false)
      return
    }

    // 2️⃣ Insert profile into profiles table
    const { error: profileError } = await supabase
      .from('profiles')
      .insert([
        {
          id: authData.user.id,
          full_name: fullName,
          role: userType,
        },
      ])

    if (profileError) {
      setError(profileError.message)
      setLoading(false)
      return
    }

    setLoading(false)

    // 3️⃣ Redirect to dashboard (or login page if email confirmation is required)
    window.location.href = '/dashboard'
  }

  return (
    <div className="signup-page">
      <header className="signup-header">
        <Link to="/">
          <img src={IMGlogo} alt="ResQHub Logo" className="signup-logo" />
        </Link>
      </header>

      <main className="signup-main">
        <div className="signup-card">
          <div className="signup-card-header">
            <img src={IMGlogo} alt="ResQHub Logo" className="signup-card-logo" />
            <p className="signup-tagline">Empowering Communities in Times of Crisis</p>
          </div>

          <h1 className="signup-title">Sign Up Here</h1>

          <form className="signup-form" onSubmit={handleSignup}>
            {/* User Type */}
            <div className="form-group">
              <label className="form-label">I am</label>
              <div className="radio-group">
                <label className="radio-label">
                  <input
                    type="radio"
                    name="userType"
                    value="victim"
                    checked={userType === 'victim'}
                    onChange={(e) => setUserType(e.target.value)}
                  />
                  <span>Victim</span>
                </label>
                <label className="radio-label">
                  <input
                    type="radio"
                    name="userType"
                    value="volunteer"
                    checked={userType === 'volunteer'}
                    onChange={(e) => setUserType(e.target.value)}
                  />
                  <span>Volunteer</span>
                </label>
              </div>
            </div>

            {/* Full Name */}
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                type="text"
                className="form-input"
                placeholder="Your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>

            {/* Email */}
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

            {/* Password */}
            <div className="form-group">
              <label className="form-label">Password</label>
              <div className="password-input-wrapper">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="form-input"
                  placeholder="Enter Your Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {/* Confirm Password */}
            <div className="form-group">
              <label className="form-label">Confirm Password</label>
              <div className="password-input-wrapper">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  className="form-input"
                  placeholder="Re-Enter Your Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {error && <p className="error-text">{error}</p>}

            {/* Sign Up Button */}
            <button type="submit" className="signup-submit-btn" disabled={loading}>
              {loading ? 'Signing up...' : 'Sign Up'}
            </button>

            {/* Login Link */}
            <p className="login-prompt">
              Already have an account? <Link to="/login" className="login-link">Login here.</Link>
            </p>
          </form>
        </div>
      </main>

      <footer className="signup-footer">
        <p>© 2025 ResQHub. All rights reserved.</p>
      </footer>
    </div>
  )
}

export default Signup
