import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import LoadingSpinner from '../components/LoadingSpinner'
import './Profile.css'

function Profile() {
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [fullName, setFullName] = useState('')
  const [editingName, setEditingName] = useState(false)

  const IMGlogo = '/images/logo_tp_black.png'

  // Fetch user and profile data
  useEffect(() => {
    const fetchUserData = async () => {
      try {
        setLoading(true)
        const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()
        
        if (authError) throw authError
        if (!authUser) {
          navigate('/login')
          return
        }

        setUser(authUser)

        // Fetch profile
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authUser.id)
          .single()

        if (profileError && profileError.code !== 'PGRST116') {
          throw profileError
        }

        if (profileData) {
          setProfile(profileData)
          setFullName(profileData.full_name || '')
        } else {
          // Create profile if it doesn't exist
          const { data: newProfile, error: createError } = await supabase
            .from('profiles')
            .insert([
              {
                id: authUser.id,
                full_name: authUser.email?.split('@')[0] || 'User',
                role: 'volunteer' // Default role
              }
            ])
            .select()
            .single()

          if (createError) throw createError
          setProfile(newProfile)
          setFullName(newProfile.full_name || '')
        }
      } catch (err) {
        console.error('Error fetching user data:', err)
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchUserData()
  }, [navigate])

  // Handle profile picture upload
  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file || !user) return

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file')
      return
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be less than 5MB')
      return
    }

    try {
      setUploading(true)
      setError(null)

      // Delete old profile picture if it exists
      if (profile?.avatar_url) {
        try {
          // Extract file path from URL
          const urlParts = profile.avatar_url.split('/Profile Pictures/')
          if (urlParts.length > 1) {
            const filePath = urlParts[1].split('?')[0] // Remove query params
            await supabase.storage
              .from('Profile Pictures')
              .remove([filePath])
          }
        } catch (deleteErr) {
          console.warn('Error deleting old profile picture:', deleteErr)
          // Continue even if deletion fails
        }
      }

      // Upload new profile picture
      const fileExt = file.name.split('.').pop()
      const fileName = `${user.id}/${Date.now()}.${fileExt}`

      const { error: uploadError } = await supabase.storage
        .from('Profile Pictures')
        .upload(fileName, file, {
          cacheControl: '3600',
          upsert: false
        })

      if (uploadError) throw uploadError

      // Get public URL
      const {
        data: { publicUrl }
      } = supabase.storage.from('Profile Pictures').getPublicUrl(fileName)

      // Update profile with new avatar URL
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', user.id)

      if (updateError) throw updateError

      // Update local state
      setProfile(prev => ({ ...prev, avatar_url: publicUrl }))
    } catch (err) {
      console.error('Error uploading profile picture:', err)
      setError(err.message || 'Failed to upload profile picture')
    } finally {
      setUploading(false)
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }

  // Handle delete profile picture
  const handleDeletePicture = async () => {
    if (!profile?.avatar_url || !user) return

    if (!window.confirm('Are you sure you want to remove your profile picture?')) {
      return
    }

    try {
      setUploading(true)
      setError(null)

      // Delete from storage
      const urlParts = profile.avatar_url.split('/Profile Pictures/')
      if (urlParts.length > 1) {
        const filePath = urlParts[1].split('?')[0]
        const { error: deleteError } = await supabase.storage
          .from('Profile Pictures')
          .remove([filePath])

        if (deleteError) throw deleteError
      }

      // Update profile to remove avatar_url
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: null })
        .eq('id', user.id)

      if (updateError) throw updateError

      // Update local state
      setProfile(prev => ({ ...prev, avatar_url: null }))
    } catch (err) {
      console.error('Error deleting profile picture:', err)
      setError(err.message || 'Failed to delete profile picture')
    } finally {
      setUploading(false)
    }
  }

  // Handle update full name
  const handleUpdateName = async () => {
    if (!user || !fullName.trim()) return

    try {
      setError(null)
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ full_name: fullName.trim() })
        .eq('id', user.id)

      if (updateError) throw updateError

      setProfile(prev => ({ ...prev, full_name: fullName.trim() }))
      setEditingName(false)
    } catch (err) {
      console.error('Error updating name:', err)
      setError(err.message || 'Failed to update name')
    }
  }

  // Handle logout
  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/login')
  }

  // Get role display name
  const getRoleDisplay = (role) => {
    if (!role) return 'Not set'
    return role.charAt(0).toUpperCase() + role.slice(1)
  }

  // Get status display
  const getStatusDisplay = (status) => {
    if (!status) return 'Not set'
    return status.charAt(0).toUpperCase() + status.slice(1)
  }

  if (loading) {
    return <LoadingSpinner message="Loading profile..." />
  }

  if (error && !profile) {
    return (
      <div className="profile-page">
        <div className="profile-error">Error: {error}</div>
      </div>
    )
  }

  return (
    <div className="profile-page">
      {/* Left Sidebar */}
      <aside className="profile-sidebar">
        <div className="profile-sidebar-logo">
          <img src={IMGlogo} alt="ResQHub Logo" />
        </div>

        <nav className="profile-sidebar-nav">
          <button
            className="profile-nav-item"
            type="button"
            onClick={() => {
              if (profile?.role === 'victim') {
                navigate('/victim-dashboard')
              } else {
                navigate('/dashboard')
              }
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            <span>Home</span>
          </button>

          {profile?.role === 'volunteer' && (
            <button
              className="profile-nav-item"
              type="button"
              onClick={() => navigate('/my-responses')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                <polyline points="14 2 14 8 20 8"/>
                <line x1="16" y1="13" x2="8" y2="13"/>
                <line x1="16" y1="17" x2="8" y2="17"/>
                <polyline points="10 9 9 9 8 9"/>
              </svg>
              <span>My Responses</span>
            </button>
          )}

          <button className="profile-nav-item active" type="button">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            <span>Profile</span>
          </button>
        </nav>

        <div className="profile-sidebar-footer">
          <button className="profile-nav-item logout-btn" onClick={handleLogout}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="profile-main">
        {/* Header */}
        <header className="profile-header">
          <h1 className="profile-title">My Profile</h1>
        </header>

        {/* Profile Content */}
        <section className="profile-content">
          {error && (
            <div className="profile-error-banner">
              {error}
            </div>
          )}

          {/* Profile Picture Section */}
          <div className="profile-picture-section">
            <div className="profile-avatar-container">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt="Profile"
                  className="profile-avatar-image"
                />
              ) : (
                <div className="profile-avatar-placeholder">
                  {profile?.full_name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'U'}
                </div>
              )}
              {uploading && (
                <div className="profile-avatar-overlay">
                  <div className="profile-avatar-spinner"></div>
                </div>
              )}
            </div>
            <div className="profile-picture-actions">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                className="profile-btn profile-btn-primary"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? 'Uploading...' : 'Change Picture'}
              </button>
              {profile?.avatar_url && (
                <button
                  type="button"
                  className="profile-btn profile-btn-secondary"
                  onClick={handleDeletePicture}
                  disabled={uploading}
                >
                  Remove Picture
                </button>
              )}
            </div>
          </div>

          {/* Profile Information */}
          <div className="profile-info-section">
            <h2 className="profile-section-title">Personal Information</h2>

            <div className="profile-info-grid">
              {/* Full Name */}
              <div className="profile-info-item">
                <label className="profile-info-label">Full Name</label>
                {editingName ? (
                  <div className="profile-info-edit">
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="profile-input"
                      placeholder="Enter your full name"
                    />
                    <button
                      type="button"
                      className="profile-btn profile-btn-primary profile-btn-small"
                      onClick={handleUpdateName}
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      className="profile-btn profile-btn-secondary profile-btn-small"
                      onClick={() => {
                        setFullName(profile?.full_name || '')
                        setEditingName(false)
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="profile-info-value-container">
                    <span className="profile-info-value">
                      {profile?.full_name || 'Not set'}
                    </span>
                    <button
                      type="button"
                      className="profile-edit-icon"
                      onClick={() => setEditingName(true)}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                      </svg>
                    </button>
                  </div>
                )}
              </div>

              {/* Email */}
              <div className="profile-info-item">
                <label className="profile-info-label">Email</label>
                <span className="profile-info-value">{user?.email || 'Not available'}</span>
              </div>

              {/* Role */}
              <div className="profile-info-item">
                <label className="profile-info-label">Role</label>
                <span className="profile-info-value profile-info-badge">
                  {getRoleDisplay(profile?.role)}
                </span>
              </div>

              {/* Status (for volunteers) */}
              {profile?.role === 'volunteer' && (
                <div className="profile-info-item">
                  <label className="profile-info-label">Status</label>
                  <span className="profile-info-value profile-info-badge">
                    {getStatusDisplay(profile?.status)}
                  </span>
                </div>
              )}

              {/* Account Created */}
              <div className="profile-info-item">
                <label className="profile-info-label">Account Created</label>
                <span className="profile-info-value">
                  {profile?.created_at
                    ? new Date(profile.created_at).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })
                    : 'Not available'}
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}

export default Profile

