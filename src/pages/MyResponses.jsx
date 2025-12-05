import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import GoogleMapComponent from '../components/GoogleMap'
import LoadingSpinner from '../components/LoadingSpinner'
import './Dashboard.css'

function MyResponses() {
  const navigate = useNavigate()
  const location = useLocation()
  const [incidents, setIncidents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [user, setUser] = useState(null)
  const [userProfile, setUserProfile] = useState(null)
  const [userLocation, setUserLocation] = useState(null)
  const [mapCenter, setMapCenter] = useState({ lat: 39.8283, lng: -98.5795 })

  // Fetch user on mount
  useEffect(() => {
    let isMounted = true
    let profileChannel = null

    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!isMounted) return
      setUser(user)
      
      if (user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single()
        
        if (profile && isMounted) {
          setUserProfile(profile)
        }

        profileChannel = supabase
          .channel('my-responses-profile-changes')
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'profiles',
              filter: `id=eq.${user.id}`
            },
            (payload) => {
              if (isMounted && payload.new) {
                setUserProfile(payload.new)
              }
            }
          )
          .subscribe()
      }
    }
    getUser()

    return () => {
      isMounted = false
      if (profileChannel) {
        supabase.removeChannel(profileChannel)
      }
    }
  }, [])

  // Get user's current location
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          }
          setUserLocation(location)
          setMapCenter(location)
        },
        () => {
          // Use default center if geolocation fails
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0
        }
      )
    }
  }, [])

  // Fetch incidents that the user has responded to
  useEffect(() => {
    let isMounted = true

    const fetchMyResponses = async () => {
      if (!user) return

      try {
        setLoading(true)
        
        // First, get all incident IDs that this volunteer has responded to
        const { data: responses, error: responsesError } = await supabase
          .from('responses')
          .select('incident_id')
          .eq('volunteer_id', user.id)

        if (responsesError) {
          if (isMounted) setError(responsesError.message)
          return
        }

        if (!responses || responses.length === 0) {
          if (isMounted) {
            setIncidents([])
            setLoading(false)
          }
          return
        }

        const incidentIds = responses.map(r => r.incident_id)

        // Fetch the actual incidents
        const { data: incidentsData, error: incidentsError } = await supabase
          .from('incidents')
          .select('*')
          .in('id', incidentIds)
          .order('reported_at', { ascending: false })

        if (incidentsError) {
          if (isMounted) setError(incidentsError.message)
          return
        }

        if (!isMounted) return

        // Format incidents with distance and time ago
        const formattedIncidents = (incidentsData || []).map(incident => {
          let distance = null
          
          if (userLocation && 
              userLocation.lat != null && 
              userLocation.lng != null && 
              incident.latitude != null && 
              incident.longitude != null) {
            distance = calculateDistance(
              userLocation.lat,
              userLocation.lng,
              incident.latitude,
              incident.longitude
            )
          }

          return {
            ...incident,
            timeAgo: getTimeAgo(incident.reported_at),
            distance: distance != null ? Number(distance.toFixed(1)) : null,
            location: incident.address || 'Unknown location',
            media_urls: incident.media_urls || [],
            status: incident.status || 'Reported',
            flag_real_count: incident.flag_real_count || 0,
            flag_false_count: incident.flag_false_count || 0
          }
        })

        setIncidents(formattedIncidents)
        setError(null)
      } catch (err) {
        if (isMounted) setError(err.message)
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    fetchMyResponses()

    // Set up real-time subscription
    const incidentsChannel = supabase
      .channel('my-responses-incidents-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'incidents'
        },
        () => {
          if (isMounted) fetchMyResponses()
        }
      )
      .subscribe()

    const responsesChannel = supabase
      .channel('my-responses-responses-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'responses'
        },
        () => {
          if (isMounted) fetchMyResponses()
        }
      )
      .subscribe()

    return () => {
      isMounted = false
      supabase.removeChannel(incidentsChannel)
      supabase.removeChannel(responsesChannel)
    }
  }, [user, userLocation])

  // Helper function to calculate distance
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) {
      return null
    }
    
    const lat1Num = typeof lat1 === 'string' ? parseFloat(lat1) : lat1
    const lon1Num = typeof lon1 === 'string' ? parseFloat(lon1) : lon1
    const lat2Num = typeof lat2 === 'string' ? parseFloat(lat2) : lat2
    const lon2Num = typeof lon2 === 'string' ? parseFloat(lon2) : lon2
    
    if (isNaN(lat1Num) || isNaN(lon1Num) || isNaN(lat2Num) || isNaN(lon2Num)) {
      return null
    }
    
    const R = 6371 // Earth's radius in kilometers
    const dLat = ((lat2Num - lat1Num) * Math.PI) / 180
    const dLon = ((lon2Num - lon1Num) * Math.PI) / 180
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1Num * Math.PI) / 180) *
        Math.cos((lat2Num * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2)
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
    const distance = R * c
    
    return distance >= 0 ? distance : null
  }

  // Helper function to calculate time ago
  const getTimeAgo = (timestamp) => {
    if (!timestamp) return 'Unknown'
    
    const now = new Date()
    const time = new Date(timestamp)
    const diffInSeconds = Math.floor((now - time) / 1000)

    if (diffInSeconds < 60) {
      return `${diffInSeconds} secs ago`
    } else if (diffInSeconds < 3600) {
      const mins = Math.floor(diffInSeconds / 60)
      return `${mins} ${mins === 1 ? 'min' : 'mins'} ago`
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600)
      return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`
    } else {
      const days = Math.floor(diffInSeconds / 86400)
      return `${days} ${days === 1 ? 'day' : 'days'} ago`
    }
  }

  // Get severity color class
  const getSeverityClass = (severity) => {
    const severityLower = severity?.toLowerCase() || 'low'
    if (severityLower === 'critical') return 'severity-critical'
    if (severityLower === 'high') return 'severity-high'
    if (severityLower === 'medium') return 'severity-medium'
    return 'severity-low'
  }

  // Get status color class
  const getStatusClass = (status) => {
    const statusLower = status?.toLowerCase() || 'reported'
    if (statusLower === 'completed') return 'status-completed'
    if (statusLower === 'help coming') return 'status-help-coming'
    return 'status-reported'
  }

  // Handle logout
  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/login')
  }

  const IMGlogo = '/images/logo_tp_black.png'

  return (
    <div className="dashboard-page">
      {/* Left Sidebar */}
      <aside className="dashboard-sidebar">
        <div className="sidebar-logo">
          <img src={IMGlogo} alt="ResQHub Logo" />
        </div>
        
        <nav className="sidebar-nav">
          <a href="#" className={`nav-item ${location.pathname === '/dashboard' ? 'active' : ''}`} onClick={(e) => { e.preventDefault(); navigate('/dashboard'); }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
              <polyline points="9 22 9 12 15 12 15 22"/>
            </svg>
            <span>Home</span>
          </a>
        
          <a href="#" className={`nav-item ${location.pathname === '/my-responses' ? 'active' : ''}`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
              <polyline points="10 9 9 9 8 9"/>
            </svg>
            <span>My Responses</span>
          </a>
          
          <a href="#" className={`nav-item ${location.pathname === '/profile' ? 'active' : ''}`} onClick={(e) => { e.preventDefault(); navigate('/profile'); }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
              <circle cx="12" cy="7" r="4"/>
            </svg>
            <span>Profile</span>
          </a>
        </nav>

        <div className="sidebar-footer">
          <button className="nav-item logout-btn" onClick={handleLogout}>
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
      <main className="dashboard-main">
        {/* Header */}
        <header className="dashboard-header">
          <h1 className="dashboard-title">My Responses</h1>
          <div className="dashboard-user">
            <div 
              className="user-avatar"
              onClick={() => navigate('/profile')}
              style={{ cursor: 'pointer' }}
            >
              {userProfile?.avatar_url ? (
                <img 
                  src={userProfile.avatar_url} 
                  alt="Profile" 
                  style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '50%' }}
                />
              ) : (
                userProfile?.full_name?.charAt(0) || 'U'
              )}
            </div>
          </div>
        </header>

        {/* Incidents Grid */}
        <section className="incidents-section">
          {loading && !incidents.length ? (
            <LoadingSpinner message="Loading your responses..." />
          ) : error ? (
            <div className="error-state">Error: {error}</div>
          ) : incidents.length === 0 ? (
            <div className="empty-state">
              <p>You haven't responded to any incidents yet.</p>
              <p>Go to the Home page to see available incidents and mark "Help Coming" to respond.</p>
            </div>
          ) : (
            <div className="incidents-grid my-responses-grid">
              {incidents.map((incident) => (
                <div key={incident.id} className={`incident-card ${getSeverityClass(incident.severity)}`}>
                  <div className="incident-card-top-border"></div>
                  <div className="incident-card-content">
                  <div className="incident-header">
                    <h3 className="incident-title">{incident.title}</h3>
                    <span className={`severity-badge ${getSeverityClass(incident.severity)}`}>
                      {incident.severity || 'Low'}
                    </span>
                  </div>
                  
                  <div className="incident-content-wrapper">
                    {incident.media_urls &&
                      incident.media_urls.length > 0 &&
                      incident.media_urls[0] &&
                      (incident.media_urls[0].match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                        <div className="incident-image">
                          <img
                            src={incident.media_urls[0]}
                            alt="Incident evidence"
                            onError={(e) => {
                              e.target.style.display = 'none'
                            }}
                          />
                        </div>
                      ) : null)}
                    <div className="incident-details">
                      <div className="incident-detail-item">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                          <circle cx="12" cy="10" r="3"/>
                        </svg>
                        <span className="location-text">{incident.address || incident.location}</span>
                        {incident.distance != null && (
                          <span className="distance-text">{incident.distance} km</span>
                        )}
                      </div>
                      
                      <div className="incident-detail-item">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10"/>
                          <polyline points="12 6 12 12 16 14"/>
                        </svg>
                        <span>{incident.timeAgo}</span>
                      </div>

                      <div className="incident-detail-item">
                        <span className={`status-badge ${getStatusClass(incident.status)}`}>
                          {incident.status || 'Reported'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Flag Counts */}
                  <div className="incident-flags">
                    <div className="flag-count">
                      <span className="flag-icon real">✓</span>
                      <span>{incident.flag_real_count || 0} Real</span>
                    </div>
                    <div className="flag-count">
                      <span className="flag-icon false">✗</span>
                      <span>{incident.flag_false_count || 0} False</span>
                    </div>
                  </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="dashboard-footer">
          <p>© 2025 ResQHub. All rights reserved.</p>
        </footer>
      </main>

      {/* Right Sidebar - Overview */}
      <aside className="dashboard-overview">
        <div className="overview-section">
          <h2 className="overview-title">Overview</h2>
          
          {/* Active Incidents Map */}
          <div className="map-section">
            <h3 className="map-title">Your Responded Incidents Map</h3>
            <div className="map-container">
              <GoogleMapComponent
                center={mapCenter}
                zoom={userLocation ? 12 : 10}
                markers={incidents
                  .filter((incident) => incident.latitude && incident.longitude)
                  .map((incident) => ({
                    id: incident.id,
                    position: {
                      lat: incident.latitude,
                      lng: incident.longitude
                    },
                    title: incident.title || 'Incident',
                    icon: {
                      url: 'http://maps.google.com/mapfiles/ms/icons/blue-dot.png'
                    }
                  }))}
                mapContainerStyle={{ width: '100%', height: '300px' }}
                options={{
                  disableDefaultUI: false,
                  zoomControl: true,
                  streetViewControl: false,
                  mapTypeControl: false,
                  fullscreenControl: false
                }}
              />
            </div>
            <p className="map-caption">
              Markers show incidents you've responded to. Zoom in for details.
            </p>
            <button
              type="button"
              className="view-full-map-btn"
              onClick={() => {
                navigate('/full-map')
              }}
            >
              View Full Map
            </button>
          </div>
        </div>
      </aside>
    </div>
  )
}

export default MyResponses

