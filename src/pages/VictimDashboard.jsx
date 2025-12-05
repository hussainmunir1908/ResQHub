import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import GoogleMapComponent from '../components/GoogleMap'
import { useJsApiLoader, Autocomplete } from '@react-google-maps/api'
import LoadingSpinner from '../components/LoadingSpinner'
import './VictimDashboard.css'

function VictimDashboard() {
  const navigate = useNavigate()

  const [user, setUser] = useState(null)
  const [incidents, setIncidents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Modal + report form state
  const [isReportModalOpen, setIsReportModalOpen] = useState(false)
  const [reportType, setReportType] = useState('Earthquake')
  const [reportSeverity, setReportSeverity] = useState('High')
  const [reportDescription, setReportDescription] = useState('')
  const [reportAddress, setReportAddress] = useState('')
  const [reportLatitude, setReportLatitude] = useState(null)
  const [reportLongitude, setReportLongitude] = useState(null)
  const [mapCenter, setMapCenter] = useState({ lat: 39.8283, lng: -98.5795 })
  const [selectedLocation, setSelectedLocation] = useState(null)
  const [reportMediaFiles, setReportMediaFiles] = useState([])
  const [reportSubmitting, setReportSubmitting] = useState(false)
  const [reportError, setReportError] = useState('')

  // Delete confirmation modal state
  const [deleteConfirmModal, setDeleteConfirmModal] = useState(null) // null or { incidentId, incidentTitle }
  const [completingIncident, setCompletingIncident] = useState(null) // Track which incident is being completed

  // Google Maps Autocomplete ref
  const autocompleteRef = useRef(null)
  const geocoderRef = useRef(null)

  // Load Google Maps API
  const { isLoaded: isMapsLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
    libraries: ['places']
  })

  const IMGlogo = '/images/logo_tp_black.png'

  // Helper: load incidents for a given victim id
  const reloadIncidents = async (victimId) => {
    const { data, error: incidentsError } = await supabase
      .from('incidents')
      .select('*')
      .eq('victim_id', victimId)
      .order('reported_at', { ascending: false })

    if (incidentsError) {
      throw incidentsError
    }

    const formatted = (data || []).map((incident) => ({
      ...incident,
      // Use schema fields directly
      type: incident.title || 'Incident',
      location: incident.address || 'Unknown location',
      timestamp: incident.reported_at,
      status: incident.status || 'Reported',
      description: incident.description || null,
      media_urls: incident.media_urls || [],
      flag_real_count: incident.flag_real_count || 0,
      flag_false_count: incident.flag_false_count || 0
    }))

    setIncidents(formatted)
  }

  // Fetch signed-in user and their incidents
  useEffect(() => {
    let isMounted = true

    const loadUserAndIncidents = async () => {
      try {
        const {
          data: { user },
          error: userError
        } = await supabase.auth.getUser()

        if (userError) {
          throw userError
        }

        if (!user) {
          // Not logged in – send back to login
          navigate('/login')
          return
        }

        if (!isMounted) return
        setUser(user)

        setLoading(true)
        await reloadIncidents(user.id)
        if (!isMounted) return
        setError(null)
      } catch (err) {
        console.error('Error loading victim incidents:', err)
        if (isMounted) {
          setError(err.message || 'Failed to load incidents.')
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    loadUserAndIncidents()

    return () => {
      isMounted = false
    }
  }, [navigate])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/login')
  }

  const formatTimestamp = (value) => {
    if (!value) return 'Unknown'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return 'Unknown'

    return `${date.toLocaleDateString()} ${date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    })}`
  }

  const getStatusLabel = (status) => {
    const s = (status || '').toLowerCase()
    if (s === 'help coming' || s === 'help_on_way' || s === 'help on way') return 'Help Coming'
    if (s === 'completed' || s === 'resolved') return 'Completed'
    if (s === 'reported') return 'Reported'
    return status || 'Reported'
  }

  const getStatusClass = (status) => {
    const s = (status || '').toLowerCase()
    if (s === 'help coming' || s === 'help_on_way' || s === 'help on way') return 'status-pill-help'
    if (s === 'completed' || s === 'resolved') return 'status-pill-completed'
    if (s === 'reported') return 'status-pill-reported'
    return 'status-pill-reported'
  }

  // Handle marking incident as completed
  const handleMarkCompleted = async (incidentId) => {
    if (!user) return

    try {
      setCompletingIncident(incidentId)

      // Update incident status to "Completed"
      const { error: updateError } = await supabase
        .from('incidents')
        .update({ status: 'Completed' })
        .eq('id', incidentId)
        .eq('victim_id', user.id) // Ensure only the victim can mark their own incident as completed

      if (updateError) throw updateError

      // Refresh incidents list
      await reloadIncidents(user.id)
    } catch (err) {
      console.error('Error marking incident as completed:', err)
      setReportError(err.message || 'Failed to mark incident as completed')
    } finally {
      setCompletingIncident(null)
    }
  }

  const openReportModal = () => {
    setReportError('')
    setIsReportModalOpen(true)
    // Get user's current location if available
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const center = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          }
          setMapCenter(center)
        },
        () => {
          // Use default center if geolocation fails
        }
      )
    }
  }

  const closeReportModal = () => {
    if (reportSubmitting) return
    setIsReportModalOpen(false)
    // Reset form when closing
    setReportType('Earthquake')
    setReportSeverity('High')
    setReportDescription('')
    setReportAddress('')
    setReportLatitude(null)
    setReportLongitude(null)
    setSelectedLocation(null)
    setReportMediaFiles([])
    setReportError('')
    setMapCenter({ lat: 39.8283, lng: -98.5795 })
  }

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || [])
    // Filter to only images and videos
    const validFiles = files.filter(
      (file) =>
        file.type.startsWith('image/') || file.type.startsWith('video/')
    )
    setReportMediaFiles((prev) => [...prev, ...validFiles])
  }

  const handlePlaceSelect = () => {
    if (autocompleteRef.current) {
      const place = autocompleteRef.current.getPlace()
      if (place.geometry) {
        const location = {
          lat: place.geometry.location.lat(),
          lng: place.geometry.location.lng()
        }
        setSelectedLocation(location)
        setMapCenter(location)
        setReportLatitude(location.lat)
        setReportLongitude(location.lng)
        setReportAddress(place.formatted_address || place.name)
      }
    }
  }

  const handleMapClick = (e) => {
    if (e.latLng) {
      const location = {
        lat: e.latLng.lat(),
        lng: e.latLng.lng()
      }
      setSelectedLocation(location)
      setReportLatitude(location.lat)
      setReportLongitude(location.lng)

      // Reverse geocode to get address
      if (!geocoderRef.current && window.google) {
        geocoderRef.current = new window.google.maps.Geocoder()
      }
      if (geocoderRef.current) {
        geocoderRef.current.geocode({ location }, (results, status) => {
          if (status === 'OK' && results[0]) {
            setReportAddress(results[0].formatted_address)
          }
        })
      }
    }
  }

  const removeMediaFile = (index) => {
    setReportMediaFiles((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmitReport = async (e) => {
    e.preventDefault()
    if (!user) return

    setReportError('')
    
    // Validate that at least one image is uploaded
    if (reportMediaFiles.length === 0) {
      setReportError('Please upload at least one image as evidence. Image evidence is required.')
      return
    }

    setReportSubmitting(true)

    try {
      // Upload media files to Supabase Storage first
      let mediaUrls = []
      if (reportMediaFiles.length > 0) {
        const uploadPromises = reportMediaFiles.map(async (file, index) => {
          const fileExt = file.name.split('.').pop()
          const fileName = `${user.id}/${Date.now()}_${index}.${fileExt}`

          const { error: uploadError } = await supabase.storage
            .from('MediaEvidence')
            .upload(fileName, file, {
              cacheControl: '3600',
              upsert: false
            })

          if (uploadError) {
            throw uploadError
          }

          // Get public URL
          const {
            data: { publicUrl }
          } = supabase.storage.from('MediaEvidence').getPublicUrl(fileName)

          return publicUrl
        })

        mediaUrls = await Promise.all(uploadPromises)
      }

      // Insert incident with description and media_urls
      const { error: insertError } = await supabase.from('incidents').insert([
        {
          title: reportType,
          severity: reportSeverity,
          address: reportAddress,
          description: reportDescription || null,
          media_urls: mediaUrls,
          distance: null,
          // reported_at will use default now() in DB
          latitude: reportLatitude,
          longitude: reportLongitude,
          victim_id: user.id
        }
      ])

      if (insertError) {
        setReportError(insertError.message)
        setReportSubmitting(false)
        return
      }

      // Refresh list
      await reloadIncidents(user.id)

      // Reset form
      setReportType('Earthquake')
      setReportSeverity('High')
      setReportDescription('')
      setReportAddress('')
      setReportLatitude(null)
      setReportLongitude(null)
      setSelectedLocation(null)
      setReportMediaFiles([])

      setIsReportModalOpen(false)
    } catch (err) {
      setReportError(err.message || 'Failed to submit report.')
    } finally {
      setReportSubmitting(false)
    }
  }

  const handleDeleteIncident = async (incidentId) => {
    if (!user) return

    try {
      // First, get the incident to delete media files
      const { data: incident } = await supabase
        .from('incidents')
        .select('media_urls')
        .eq('id', incidentId)
        .eq('victim_id', user.id)
        .single()

      // Delete media files from storage if they exist
      if (incident?.media_urls && incident.media_urls.length > 0) {
        const filePaths = incident.media_urls.map((url) => {
          // Extract file path from public URL
          // URL format: https://[project].supabase.co/storage/v1/object/public/MediaEvidence/[filepath]
          const urlParts = url.split('/MediaEvidence/')
          if (urlParts.length > 1) {
            return urlParts[1]
          }
          // Fallback: try to extract from any bucket name pattern
          const fallbackParts = url.split('/object/public/')
          if (fallbackParts.length > 1) {
            const pathAfterBucket = fallbackParts[1].split('/').slice(1).join('/')
            return pathAfterBucket
          }
          return null
        }).filter(Boolean)

        if (filePaths.length > 0) {
          await supabase.storage
            .from('MediaEvidence')
            .remove(filePaths)
        }
      }

      // Delete the incident record
      const { error: deleteError } = await supabase
        .from('incidents')
        .delete()
        .eq('id', incidentId)
        .eq('victim_id', user.id)

      if (deleteError) {
        throw deleteError
      }

      // Refresh list by removing from state immediately and then reloading
      setIncidents((prev) => prev.filter((inc) => inc.id !== incidentId))
      setDeleteConfirmModal(null)

      // Also reload from database to ensure consistency
      if (user) {
        try {
          await reloadIncidents(user.id)
        } catch (reloadErr) {
          console.error('Error reloading incidents after delete:', reloadErr)
        }
      }
    } catch (err) {
      console.error('Error deleting incident:', err)
      setReportError(err.message || 'Failed to delete incident.')
    }
  }

  return (
    <div className="victim-dashboard-page">
      {/* Left Sidebar */}
      <aside className="victim-sidebar">
        <div className="victim-sidebar-logo">
          <img src={IMGlogo} alt="ResQHub Logo" />
        </div>

        <nav className="victim-sidebar-nav">
          <button className="victim-nav-item active" type="button">
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
            <span>My Reports</span>
          </button>

          <button 
            className="victim-nav-item" 
            type="button"
            onClick={() => navigate('/profile')}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <span>Profile</span>
          </button>
        </nav>

        <div className="victim-sidebar-footer">
          <button
            className="victim-nav-item logout"
            type="button"
            onClick={handleLogout}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="victim-main">
        {/* Header */}
        <header className="victim-header">
          <h1 className="victim-title">My Reported Incidents</h1>
        </header>

        {/* Quick Actions */}
        <section className="victim-quick-actions">
          <div className="victim-quick-text">
            <h2>Quick Actions</h2>
            <p>Report a new incident or update your status.</p>
          </div>
          <button
            type="button"
            className="victim-report-btn"
            onClick={openReportModal}
          >
            Report a New Incident
          </button>
        </section>

        {/* Incidents Grid */}
        <section className="victim-incidents-section">
          {loading && !incidents.length ? (
            <LoadingSpinner message="Loading your incidents..." />
          ) : error ? (
            <div className="victim-incidents-grid">
              <div className="victim-empty-card">
                <p className="victim-empty-title">Could not load incidents</p>
                <p className="victim-empty-subtitle">{error}</p>
              </div>
            </div>
          ) : incidents.length === 0 ? (
            <div className="victim-incidents-grid">
              <div className="victim-empty-card">
                <p className="victim-empty-title">No incidents reported yet</p>
                <p className="victim-empty-subtitle">
                  When you report an incident, it will appear here with its
                  location, time and status.
                </p>
              </div>
            </div>
          ) : (
            <div className="victim-incidents-grid">
              {incidents.map((incident) => (
                <article key={incident.id} className="victim-incident-card">
                  <header className="victim-incident-header">
                    <h3 className="victim-incident-title">
                      {incident.type || 'Incident'}
                    </h3>
                    <div className="victim-incident-header-badges">
                      <span
                        className={`victim-status-pill ${getStatusClass(
                          incident.status
                        )}`}
                      >
                        {getStatusLabel(incident.status)}
                      </span>
                      {(incident.flag_real_count > 0 || incident.flag_false_count > 0) && (
                        <div className="victim-flag-counts">
                          <span className="victim-flag-count real">
                            ✓ {incident.flag_real_count || 0}
                          </span>
                          <span className="victim-flag-count false">
                            ✗ {incident.flag_false_count || 0}
                          </span>
                        </div>
                      )}
                    </div>
                  </header>

                  <div className="victim-incident-body">
                    <div className="victim-incident-content-wrapper">
                      {incident.media_urls &&
                        incident.media_urls.length > 0 &&
                        incident.media_urls[0] &&
                        (incident.media_urls[0].match(/\.(jpg|jpeg|png|gif|webp)$/i) ? (
                          <div className="victim-incident-image">
                            <img
                              src={incident.media_urls[0]}
                              alt="Incident evidence"
                              onError={(e) => {
                                e.target.style.display = 'none'
                              }}
                            />
                          </div>
                        ) : null)}
                      <div className="victim-incident-text-content">
                        {incident.description && (
                          <div className="victim-incident-row">
                            <span className="victim-incident-label">
                              Description:
                            </span>
                            <span className="victim-incident-value">
                              {incident.description}
                            </span>
                          </div>
                        )}
                        <div className="victim-incident-row">
                          <span className="victim-incident-label">Location:</span>
                          <span className="victim-incident-value">
                            {incident.location}
                          </span>
                        </div>
                        <div className="victim-incident-row">
                          <span className="victim-incident-label">Timestamp:</span>
                          <span className="victim-incident-value">
                            {formatTimestamp(incident.timestamp)}
                          </span>
                        </div>
                        {incident.media_urls &&
                          incident.media_urls.length > 0 && (
                            <div className="victim-incident-row">
                              <span className="victim-incident-label">Media:</span>
                              <span className="victim-incident-value">
                                {incident.media_urls.length} file(s) attached
                              </span>
                            </div>
                          )}
                      </div>
                    </div>
                  </div>
                  <div className="victim-incident-actions">
                    {incident.status !== 'Completed' && (
                      <button
                        type="button"
                        className="victim-complete-btn"
                        onClick={() => handleMarkCompleted(incident.id)}
                        disabled={completingIncident === incident.id}
                      >
                        {completingIncident === incident.id ? 'Processing...' : 'Mark as Completed'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="victim-delete-btn"
                      onClick={() =>
                        setDeleteConfirmModal({
                          incidentId: incident.id,
                          incidentTitle: incident.type || 'Incident'
                        })
                      }
                    >
                      Delete Report
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Footer */}
        <footer className="victim-footer">
          <p>© 2025 ResQHub. All rights reserved.</p>
        </footer>
      </main>

      {isReportModalOpen && (
        <div className="victim-modal-backdrop" onClick={closeReportModal}>
          <div
            className="victim-modal"
            onClick={(e) => {
              e.stopPropagation()
            }}
          >
            <header className="victim-modal-header">
              <h2>Report a Disaster Incident</h2>
              <p>Please provide detailed information about the incident.</p>
            </header>

            <form className="victim-modal-form" onSubmit={handleSubmitReport}>
              {/* Disaster Type */}
              <div className="victim-form-group">
                <label className="victim-form-label">Disaster Type</label>
                <select
                  className="victim-form-select"
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value)}
                >
                  <option value="Earthquake">Earthquake</option>
                  <option value="Flood">Flood</option>
                  <option value="Wildfire">Wildfire</option>
                  <option value="Hurricane">Hurricane</option>
                  <option value="Tornado">Tornado</option>
                  <option value="Landslide">Landslide</option>
                  <option value="Volcanic Eruption">Volcanic Eruption</option>
                  <option value="Tsunami">Tsunami</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              {/* Severity */}
              <div className="victim-form-group">
                <label className="victim-form-label">Severity</label>
                <select
                  className="victim-form-select"
                  value={reportSeverity}
                  onChange={(e) => setReportSeverity(e.target.value)}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>

              {/* Detailed Description */}
              <div className="victim-form-group">
                <label className="victim-form-label">Detailed Description</label>
                <textarea
                  className="victim-form-textarea"
                  rows={4}
                  placeholder="Describe the incident, including its nature, extent, and any immediate dangers."
                  value={reportDescription}
                  onChange={(e) => setReportDescription(e.target.value)}
                />
              </div>

              {/* Location */}
              <div className="victim-form-group">
                <label className="victim-form-label">Location</label>
                <div className="victim-location-row">
                  {isMapsLoaded ? (
                    <Autocomplete
                      onLoad={(autocomplete) => {
                        autocompleteRef.current = autocomplete
                      }}
                      onPlaceChanged={handlePlaceSelect}
                    >
                      <input
                        type="text"
                        className="victim-form-input"
                        placeholder="Enter address or place name"
                        value={reportAddress}
                        onChange={(e) => setReportAddress(e.target.value)}
                        required
                      />
                    </Autocomplete>
                  ) : (
                    <input
                      type="text"
                      className="victim-form-input"
                      placeholder="Enter address or place name"
                      value={reportAddress}
                      onChange={(e) => setReportAddress(e.target.value)}
                      required
                    />
                  )}
                  <button
                    type="button"
                    className="victim-autodetect-btn"
                    onClick={() => {
                      if (!navigator.geolocation) return
                      navigator.geolocation.getCurrentPosition((pos) => {
                        const location = {
                          lat: pos.coords.latitude,
                          lng: pos.coords.longitude
                        }
                        setSelectedLocation(location)
                        setMapCenter(location)
                        setReportLatitude(location.lat)
                        setReportLongitude(location.lng)
                        // Reverse geocode
                        if (!geocoderRef.current && window.google) {
                          geocoderRef.current = new window.google.maps.Geocoder()
                        }
                        if (geocoderRef.current) {
                          geocoderRef.current.geocode({ location }, (results, status) => {
                            if (status === 'OK' && results[0]) {
                              setReportAddress(results[0].formatted_address)
                            }
                          })
                        }
                      })
                    }}
                  >
                    Auto-Detect
                  </button>
                </div>
              </div>

              {/* Map */}
              <div className="victim-form-group">
                <label className="victim-form-label">
                  Select location on map (click to set)
                </label>
                <div className="victim-map-container">
                  {isMapsLoaded ? (
                    <GoogleMapComponent
                      center={mapCenter}
                      zoom={selectedLocation ? 15 : 10}
                      markers={
                        selectedLocation
                          ? [
                              {
                                id: 'selected',
                                position: selectedLocation,
                                title: reportAddress || 'Selected location'
                              }
                            ]
                          : []
                      }
                      onMapClick={handleMapClick}
                      mapContainerStyle={{ width: '100%', height: '260px' }}
                      options={{
                        disableDefaultUI: false,
                        zoomControl: true,
                        streetViewControl: false,
                        mapTypeControl: false,
                        fullscreenControl: false
                      }}
                    />
                  ) : (
                    <div className="victim-map-placeholder">
                      Loading map...
                    </div>
                  )}
                </div>
              </div>

              {/* Upload Media */}
              <div className="victim-form-group">
                <label className="victim-form-label">Upload Media <span style={{ color: '#dc2626' }}>*</span></label>
                <div className="victim-upload-area">
                  <input
                    type="file"
                    id="media-upload"
                    className="victim-file-input"
                    multiple
                    accept="image/*,video/*"
                    onChange={handleFileChange}
                    required
                  />
                  <label htmlFor="media-upload" className="victim-upload-label">
                    <svg
                      width="48"
                      height="48"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                    <span>
                      Drag &amp; drop files here, or click to browse
                      (images/videos) - Required
                    </span>
                  </label>
                </div>
                {reportMediaFiles.length > 0 && (
                  <div className="victim-media-preview">
                    {reportMediaFiles.map((file, index) => (
                      <div key={index} className="victim-media-item">
                        <span className="victim-media-name">{file.name}</span>
                        <button
                          type="button"
                          className="victim-media-remove"
                          onClick={() => removeMediaFile(index)}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <p className="victim-warning-text">
                False reporting may lead to account restrictions.
              </p>

              {reportError && (
                <p className="victim-error-text">{reportError}</p>
              )}

              <div className="victim-modal-actions">
                <button
                  type="button"
                  className="victim-secondary-btn"
                  onClick={closeReportModal}
                  disabled={reportSubmitting}
                >
                  Clear / Close
                </button>
                <button
                  type="submit"
                  className="victim-primary-btn"
                  disabled={reportSubmitting}
                >
                  {reportSubmitting ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmModal && (
        <div
          className="victim-modal-backdrop"
          onClick={() => setDeleteConfirmModal(null)}
        >
          <div
            className="victim-confirm-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Confirm Deletion</h3>
            <p>
              Are you sure you want to delete the report &quot;
              {deleteConfirmModal.incidentTitle}&quot;? This action cannot be
              undone.
            </p>
            <div className="victim-confirm-actions">
              <button
                type="button"
                className="victim-secondary-btn"
                onClick={() => setDeleteConfirmModal(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="victim-delete-confirm-btn"
                onClick={() =>
                  handleDeleteIncident(deleteConfirmModal.incidentId)
                }
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default VictimDashboard


