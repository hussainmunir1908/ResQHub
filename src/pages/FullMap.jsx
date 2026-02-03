import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import GoogleMapComponent from '../components/GoogleMap'
import LoadingSpinner from '../components/LoadingSpinner'
import './FullMap.css'
import '../pages/Dashboard.css'

function FullMap() {
  const navigate = useNavigate()
  const [incidents, setIncidents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedIncident, setSelectedIncident] = useState(null)
  const [mapCenter, setMapCenter] = useState({ lat: 20, lng: 0 }) // Center of world map
  const [mapZoom, setMapZoom] = useState(2)
  const [filterStatus, setFilterStatus] = useState('all') // 'all', 'active', 'resolved'
  const [user, setUser] = useState(null)
  const [userProfile, setUserProfile] = useState(null)
  const [lightboxImage, setLightboxImage] = useState(null) // For image lightbox

  // Fetch all incidents from Supabase
  useEffect(() => {
    let isMounted = true
    let profileChannel = null

    const fetchIncidents = async () => {
      try {
        setLoading(true)
        // Filter out completed incidents - only show active ones
        const { data, error: fetchError } = await supabase
          .from('incidents')
          .select('*')
          .neq('status', 'Completed') // Exclude completed incidents
          .order('reported_at', { ascending: false })

        if (fetchError) {
          if (isMounted) setError(fetchError.message)
          return
        }

        if (!isMounted) return

        // Format incidents with time ago and ensure flag counts
        const formattedIncidents = (data || []).map((incident) => ({
          ...incident,
          timeAgo: getTimeAgo(incident.reported_at),
          status: incident.status || 'Reported', // Use actual status from database
          flag_real_count: incident.flag_real_count || 0,
          flag_false_count: incident.flag_false_count || 0,
          media_urls: incident.media_urls || []
        }))

        setIncidents(formattedIncidents)
        
        // Auto-center map on incidents if there are any
        if (formattedIncidents.length > 0) {
          const incidentsWithLocation = formattedIncidents.filter(
            (inc) => inc.latitude != null && inc.longitude != null
          )
          
          if (incidentsWithLocation.length > 0) {
            // Calculate center point of all incidents
            const avgLat = incidentsWithLocation.reduce((sum, inc) => sum + inc.latitude, 0) / incidentsWithLocation.length
            const avgLng = incidentsWithLocation.reduce((sum, inc) => sum + inc.longitude, 0) / incidentsWithLocation.length
            
            if (isMounted) {
              setMapCenter({ lat: avgLat, lng: avgLng })
              // Adjust zoom based on number of incidents
              if (incidentsWithLocation.length === 1) {
                setMapZoom(12)
              } else if (incidentsWithLocation.length < 5) {
                setMapZoom(8)
              } else {
                setMapZoom(6)
              }
            }
          }
        }
        
        setError(null)
      } catch (err) {
        if (isMounted) setError(err.message)
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    fetchIncidents()

    // Get user and profile for profile icon
    const getUser = async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser()
      if (authUser && isMounted) {
        setUser(authUser)
        // Fetch profile
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authUser.id)
          .single()
        if (profile && isMounted) setUserProfile(profile)

        // Set up real-time subscription for profile updates
        profileChannel = supabase
          .channel('fullmap-profile-changes')
          .on(
            'postgres_changes',
            {
              event: 'UPDATE',
              schema: 'public',
              table: 'profiles',
              filter: `id=eq.${authUser.id}`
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

    // Set up real-time subscription
    const incidentsChannel = supabase
      .channel('fullmap-incidents-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'incidents'
        },
        () => {
          if (isMounted) fetchIncidents()
        }
      )
      .subscribe()

    return () => {
      isMounted = false
      supabase.removeChannel(incidentsChannel)
      if (profileChannel) {
        supabase.removeChannel(profileChannel)
      }
    }
  }, [])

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

  // Determine incident status (active or resolved) based on database status
  const getIncidentStatus = (incident) => {
    const status = incident.status || 'Reported'
    // Active if status is 'Reported' or 'Help Coming', resolved if 'Completed'
    if (status === 'Completed') return 'resolved'
    return 'active'
  }

  // Get marker icon based on incident severity and status
  const getMarkerIcon = (incident) => {
    const status = getIncidentStatus(incident)
    const severity = incident.severity?.toLowerCase() || 'low'
    
    // Use different colors based on severity for active incidents
    let iconUrl = 'http://maps.google.com/mapfiles/ms/icons/red-dot.png'
    
    if (status === 'active') {
      // Different colors for different severities
      if (severity === 'critical') {
        iconUrl = 'http://maps.google.com/mapfiles/ms/icons/red-dot.png'
      } else if (severity === 'high') {
        iconUrl = 'http://maps.google.com/mapfiles/ms/icons/orange-dot.png'
      } else if (severity === 'medium') {
        iconUrl = 'http://maps.google.com/mapfiles/ms/icons/yellow-dot.png'
      } else {
        iconUrl = 'http://maps.google.com/mapfiles/ms/icons/blue-dot.png'
      }
    } else {
      // Green for resolved (though we filter these out now)
      iconUrl = 'http://maps.google.com/mapfiles/ms/icons/green-dot.png'
    }
    
    if (window.google && window.google.maps && window.google.maps.Size) {
      return {
        url: iconUrl,
        scaledSize: new window.google.maps.Size(40, 40)
      }
    }
    return {
      url: iconUrl,
      scaledSize: { width: 40, height: 40 }
    }
  }

  // Filter incidents based on status
  // Note: Completed incidents are already filtered out in the query
  const filteredIncidents = incidents.filter((incident) => {
    // All incidents shown are active (completed are excluded)
    if (filterStatus === 'all') return true
    if (filterStatus === 'active') return true // All shown incidents are active
    if (filterStatus === 'resolved') return false // No resolved incidents shown
    return true
  })

  // Get severity color
  const getSeverityColor = (severity) => {
    const s = severity?.toLowerCase() || 'low'
    if (s === 'critical' || s === 'high') return '#dc2626'
    if (s === 'medium') return '#f59e0b'
    return '#6b7280'
  }

  const IMGlogo = '/images/logo_tp_black.png'

  return (
    <div className="fullmap-page">
      {/* Header */}
      <header className="fullmap-header">
        <div className="fullmap-header-left">
          <button 
            className="fullmap-back-btn"
            onClick={() => navigate('/dashboard')}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M19 12H5"/>
              <polyline points="12 19 5 12 12 5"/>
            </svg>
            <span>Back to Dashboard</span>
          </button>
        </div>
        <div className="fullmap-header-center">
          <img src={IMGlogo} alt="ResQHub Logo" className="fullmap-logo" />
        </div>
        <div className="fullmap-header-right">
          <div 
            className="fullmap-user-avatar"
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
              userProfile?.full_name?.charAt(0)?.toUpperCase() || user?.email?.charAt(0).toUpperCase() || 'U'
            )}
            <span className="fullmap-user-status-dot"></span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="fullmap-content">
        {/* Left Panel - Filter and Legend */}
        <aside className="fullmap-sidebar">
          <button className="fullmap-filter-btn">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
            </svg>
            Filter Incidents
          </button>

          <div className="fullmap-legend">
            <h3 className="fullmap-legend-title">Legend</h3>
            <div className="fullmap-legend-item">
              <div className="fullmap-legend-icon" style={{ color: '#dc2626' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
                </svg>
              </div>
              <span>Critical/High Severity</span>
            </div>
            <div className="fullmap-legend-item">
              <div className="fullmap-legend-icon" style={{ color: '#f59e0b' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
                </svg>
              </div>
              <span>Medium Severity</span>
            </div>
            <div className="fullmap-legend-item">
              <div className="fullmap-legend-icon" style={{ color: '#3b82f6' }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>
                </svg>
              </div>
              <span>Low Severity</span>
            </div>
            <p style={{ fontSize: '0.85rem', color: '#6b7280', marginTop: '1rem', fontStyle: 'italic' }}>
              Note: Only active incidents are shown. Completed incidents are hidden.
            </p>
          </div>
        </aside>

        {/* Map Container */}
        <main className="fullmap-main">
          {loading ? (
            <LoadingSpinner message="Loading map..." />
          ) : error ? (
            <div className="fullmap-error">Error: {error}</div>
          ) : (
            <div style={{ position: 'relative', width: '100%', height: '100%' }}>
              <GoogleMapComponent
                center={mapCenter}
                zoom={mapZoom}
                markers={filteredIncidents
                  .filter((incident) => incident.latitude && incident.longitude)
                  .map((incident) => ({
                    id: incident.id,
                    position: {
                      lat: incident.latitude,
                      lng: incident.longitude
                    },
                    title: incident.title || 'Incident',
                    icon: getMarkerIcon(incident),
                    incident: incident
                  }))}
                onMarkerClick={(marker) => {
                  setSelectedIncident(marker.incident)
                }}
                mapContainerStyle={{ width: '100%', height: '100%' }}
                options={{
                  disableDefaultUI: false,
                  zoomControl: true,
                  streetViewControl: false,
                  mapTypeControl: true,
                  fullscreenControl: true,
                  mapTypeId: 'terrain'
                }}
              />
            </div>
          )}
        </main>
      </div>

      {/* Footer */}
      <footer className="fullmap-footer">
        <p>© 2025 ResQHub. All rights reserved.</p>
      </footer>

      {/* Incident Details Modal - Similar to Dashboard */}
      {selectedIncident && (
        <div className="modal-backdrop" onClick={() => setSelectedIncident(null)}>
          <div className="details-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Incident Details</h2>
              <button 
                className="modal-close-btn"
                onClick={() => setSelectedIncident(null)}
              >
                ×
              </button>
            </div>
            <div className="modal-content">
              <div className="details-section">
                <div className="detail-row">
                  <span className="detail-label">Title:</span>
                  <span className="detail-value">{selectedIncident.title}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Severity:</span>
                  <span className={`detail-value severity-badge ${getSeverityClass(selectedIncident.severity)}`}>
                    {selectedIncident.severity || 'Low'}
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Status:</span>
                  <span className={`detail-value status-badge ${getStatusClass(selectedIncident.status)}`}>
                    {selectedIncident.status || 'Reported'}
                  </span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Location:</span>
                  <span className="detail-value">{selectedIncident.address || selectedIncident.location || 'Unknown location'}</span>
                </div>
                <div className="detail-row">
                  <span className="detail-label">Reported:</span>
                  <span className="detail-value">{getTimeAgo(selectedIncident.reported_at)}</span>
                </div>
                {selectedIncident.description && (
                  <div className="detail-row full-width">
                    <span className="detail-label">Description:</span>
                    <span className="detail-value description-text">{selectedIncident.description}</span>
                  </div>
                )}
                <div className="detail-row">
                  <span className="detail-label">Flags:</span>
                  <div className="detail-value flag-summary">
                    <span className="flag-count-display real">✓ {selectedIncident.flag_real_count || 0} Real</span>
                    <span className="flag-count-display false">✗ {selectedIncident.flag_false_count || 0} False</span>
                  </div>
                </div>
              </div>
              
              {selectedIncident.media_urls && selectedIncident.media_urls.length > 0 && (
                <div className="details-images">
                  <h3>Media Evidence</h3>
                  <div className="images-grid">
                    {selectedIncident.media_urls.map((url, index) => (
                      url.match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                        <div 
                          key={index}
                          className="detail-image-item"
                          onClick={() => setLightboxImage(url)}
                        >
                          <img src={url} alt={`Evidence ${index + 1}`} />
                        </div>
                      ) : null
                    ))}
                  </div>
                </div>
              )}

              {selectedIncident.latitude && selectedIncident.longitude && (
                <div className="details-map">
                  <h3>Location on Map</h3>
                  <div className="details-map-container">
                    <GoogleMapComponent
                      center={{
                        lat: selectedIncident.latitude,
                        lng: selectedIncident.longitude
                      }}
                      zoom={15}
                      markers={[{
                        id: selectedIncident.id,
                        position: {
                          lat: selectedIncident.latitude,
                          lng: selectedIncident.longitude
                        },
                        title: selectedIncident.title || 'Incident',
                        icon: {
                          url: 'http://maps.google.com/mapfiles/ms/icons/red-dot.png'
                        }
                      }]}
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
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Image Lightbox */}
      {lightboxImage && (
        <div className="lightbox-backdrop" onClick={() => setLightboxImage(null)}>
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <button 
              className="lightbox-close-btn"
              onClick={() => setLightboxImage(null)}
            >
              ×
            </button>
            <img src={lightboxImage} alt="Incident evidence" />
          </div>
        </div>
      )}
    </div>
  )
}

export default FullMap


