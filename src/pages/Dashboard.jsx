import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../supabaseClient'
import GoogleMapComponent from '../components/GoogleMap'
import LoadingSpinner from '../components/LoadingSpinner'
import './Dashboard.css'

function Dashboard() {
  const navigate = useNavigate()
  const location = useLocation()
  const [incidents, setIncidents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [userStatus, setUserStatus] = useState('available') // 'available' or 'unavailable'
  const [user, setUser] = useState(null)
  const [userProfile, setUserProfile] = useState(null)
  const [userLocation, setUserLocation] = useState(null) // { lat, lng }
  const [mapCenter, setMapCenter] = useState({ lat: 39.8283, lng: -98.5795 })
  const [flaggingIncident, setFlaggingIncident] = useState(null) // Track which incident is being flagged
  const [respondingIncident, setRespondingIncident] = useState(null) // Track which incident is being responded to
  const [userResponses, setUserResponses] = useState(new Set()) // Track which incidents user has responded to
  const [currentPage, setCurrentPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)
  const itemsPerPage = 10 // 5 rows × 2 columns
  const [selectedIncident, setSelectedIncident] = useState(null) // For details modal
  const [lightboxImage, setLightboxImage] = useState(null) // For image lightbox

  // Fetch user on mount and get location
  useEffect(() => {
    let isMounted = true

    let profileChannel = null

    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!isMounted) return
      setUser(user)
      
      if (user) {
        // Fetch user profile
        const { data: profile } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single()
        
        if (profile && isMounted) {
          setUserProfile(profile)
          // Set availability status from profile.status
          setUserStatus(profile.status || 'available') // Default to 'available' if not set
        }

        // Set up real-time subscription for profile updates
        profileChannel = supabase
          .channel('dashboard-profile-changes')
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
                setUserStatus(payload.new.status || 'available')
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

  // Get user's current location for map center and distance calculations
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
          maximumAge: 0 // Always get fresh location
        }
      )

      // Set up watch position to update location periodically for dynamic distance updates
      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          }
          setUserLocation(location)
        },
        () => {
          // Handle error silently
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000 // Update every minute
        }
      )

      return () => {
        navigator.geolocation.clearWatch(watchId)
      }
    }
  }, [])

  // Scroll to top when page changes
  useEffect(() => {
    const incidentsSection = document.querySelector('.incidents-section')
    if (incidentsSection) {
      incidentsSection.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [currentPage])

  // Fetch incidents from Supabase
  useEffect(() => {
    let isMounted = true

    const fetchIncidents = async () => {
      try {
        setLoading(true)
        
        // First, get total count for pagination
        const { count, error: countError } = await supabase
          .from('incidents')
          .select('*', { count: 'exact', head: true })
          .neq('status', 'Completed')

        if (countError) {
          if (isMounted) setError(countError.message)
          return
        }

        const total = count || 0
        const totalPagesCount = Math.ceil(total / itemsPerPage)
        
        if (isMounted) {
          setTotalCount(total)
          setTotalPages(totalPagesCount)
          // Reset to page 1 if current page is beyond total pages
          if (currentPage > totalPagesCount && totalPagesCount > 0) {
            setCurrentPage(1)
          }
        }

        // Calculate offset for pagination
        const offset = (currentPage - 1) * itemsPerPage

        const { data, error: fetchError } = await supabase
          .from('incidents')
          .select('*')
          .neq('status', 'Completed') // Filter out completed incidents
          .order('reported_at', { ascending: false })
          .range(offset, offset + itemsPerPage - 1)

        if (fetchError) {
          if (isMounted) setError(fetchError.message)
          return
        }

        if (!isMounted) return

        // Calculate time ago, distance, and format data
        // Distance is ALWAYS calculated dynamically based on user's current location
        const formattedIncidents = (data || []).map(incident => {
          let distance = null
          
          // Always calculate distance dynamically if we have user location and incident coordinates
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

    const fetchUserResponses = async () => {
      if (!user) return
      try {
        const { data: responses } = await supabase
          .from('responses')
          .select('incident_id')
          .eq('volunteer_id', user.id)

        if (responses && isMounted) {
          setUserResponses(new Set(responses.map(r => r.incident_id)))
        }
      } catch (err) {
        console.error('Error fetching user responses:', err)
      }
    }

    fetchIncidents()
    fetchUserResponses()

    // Set up real-time subscription for incidents
    const incidentsChannel = supabase
      .channel('incidents-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'incidents'
        },
        () => {
          // Refetch incidents when changes occur
          if (isMounted) {
            fetchIncidents()
            fetchUserResponses()
          }
        }
      )
      .subscribe()

    return () => {
      isMounted = false
      supabase.removeChannel(incidentsChannel)
    }
  }, [userLocation, user, currentPage])

  // Handle user status toggle
  const handleStatusToggle = async (checked) => {
    if (!user) return

    // Toggle between 'available' and 'unavailable'
    const newStatus = checked ? 'available' : 'unavailable'

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ status: newStatus })
        .eq('id', user.id)

      if (updateError) {
        console.error('Error updating status:', updateError)
        return
      }

      setUserStatus(newStatus)
      // Update local profile state
      setUserProfile(prev => ({ ...prev, status: newStatus }))
    } catch (err) {
      console.error('Error updating status:', err)
    }
  }

  // Handle logout
  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/login')
  }

  // Helper function to calculate distance between two coordinates (Haversine formula)
  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    // Validate inputs
    if (!lat1 || !lon1 || !lat2 || !lon2) {
      return null
    }
    
    // Convert to numbers if they're strings
    const lat1Num = typeof lat1 === 'string' ? parseFloat(lat1) : lat1
    const lon1Num = typeof lon1 === 'string' ? parseFloat(lon1) : lon1
    const lat2Num = typeof lat2 === 'string' ? parseFloat(lat2) : lat2
    const lon2Num = typeof lon2 === 'string' ? parseFloat(lon2) : lon2
    
    // Check if conversion was successful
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
    
    // Return the distance (even if 0, as it might be the same location)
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

  // Get incident icon based on severity
  const getIncidentIcon = (severity) => {
    const severityLower = severity?.toLowerCase() || 'low'
    const iconColor = severityLower === 'critical' ? '#dc2626' : 
                     severityLower === 'high' ? '#ea580c' : 
                     severityLower === 'medium' ? '#f59e0b' : '#3b82f6'
    
    return (
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth="2.5">
        <path d="M12 2L2 7l10 5 10-5-10-5z"/>
        <path d="M2 17l10 5 10-5"/>
        <path d="M2 12l10 5 10-5"/>
      </svg>
    )
  }

  // Get status display
  const getStatusDisplay = (status) => {
    if (!status) return 'Reported'
    return status
  }

  // Get status color class
  const getStatusClass = (status) => {
    const statusLower = status?.toLowerCase() || 'reported'
    if (statusLower === 'completed') return 'status-completed'
    if (statusLower === 'help coming') return 'status-help-coming'
    return 'status-reported'
  }

  // Handle flagging an incident
  const handleFlagIncident = async (incidentId, flagType) => {
    if (!user || !userProfile) return

    try {
      setFlaggingIncident(incidentId)

      // Check if volunteer already flagged this incident
      const { data: existingFlagData, error: flagCheckError } = await supabase
        .from('flags')
        .select('*')
        .eq('incident_id', incidentId)
        .eq('volunteer_id', user.id)
        .maybeSingle()

      if (flagCheckError && flagCheckError.code !== 'PGRST116') {
        throw flagCheckError
      }

      const existingFlag = existingFlagData || null

      // Get current incident to check counts
      const { data: currentIncident, error: incidentError } = await supabase
        .from('incidents')
        .select('flag_real_count, flag_false_count')
        .eq('id', incidentId)
        .single()

      if (incidentError) throw incidentError

      if (existingFlag) {
        // If same flag type, remove it (toggle off)
        if (existingFlag.flag_type === flagType) {
          // Delete the flag
          const { error: deleteError } = await supabase
            .from('flags')
            .delete()
            .eq('id', existingFlag.id)

          if (deleteError) throw deleteError

          // Update incident counts
          const updateField = flagType === 'Real' ? 'flag_real_count' : 'flag_false_count'
          const newCount = Math.max(0, (currentIncident?.[updateField] || 0) - 1)
          const { error: updateError } = await supabase
            .from('incidents')
            .update({ [updateField]: newCount })
            .eq('id', incidentId)

          if (updateError) throw updateError
        } else {
          // Different flag type, update it
          const { error: updateFlagError } = await supabase
            .from('flags')
            .update({ flag_type: flagType })
            .eq('id', existingFlag.id)

          if (updateFlagError) throw updateFlagError

          // Update both counts
          const oldField = existingFlag.flag_type === 'Real' ? 'flag_real_count' : 'flag_false_count'
          const newField = flagType === 'Real' ? 'flag_real_count' : 'flag_false_count'
          const oldCount = Math.max(0, (currentIncident?.[oldField] || 0) - 1)
          const newCount = (currentIncident?.[newField] || 0) + 1
          
          const { error: updateCountError } = await supabase
            .from('incidents')
            .update({
              [oldField]: oldCount,
              [newField]: newCount
            })
            .eq('id', incidentId)

          if (updateCountError) throw updateCountError
        }
      } else {
        // Create new flag
        const { error: insertError } = await supabase
          .from('flags')
          .insert([
            {
              incident_id: incidentId,
              volunteer_id: user.id,
              flag_type: flagType
            }
          ])

        if (insertError) throw insertError

        // Update incident count
        const updateField = flagType === 'Real' ? 'flag_real_count' : 'flag_false_count'
        const newCount = (currentIncident?.[updateField] || 0) + 1
        const { error: updateError } = await supabase
          .from('incidents')
          .update({ [updateField]: newCount })
          .eq('id', incidentId)

        if (updateError) throw updateError
      }

      // Refetch incidents to update UI with pagination
      const offset = (currentPage - 1) * itemsPerPage
      const { data: updatedIncidents } = await supabase
        .from('incidents')
        .select('*')
        .neq('status', 'Completed') // Filter out completed incidents
        .order('reported_at', { ascending: false })
        .range(offset, offset + itemsPerPage - 1)

      if (updatedIncidents) {
        const formattedIncidents = updatedIncidents.map(incident => {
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
        
        // Refresh user responses
        if (user) {
          const { data: responses } = await supabase
            .from('responses')
            .select('incident_id')
            .eq('volunteer_id', user.id)
          if (responses) {
            setUserResponses(new Set(responses.map(r => r.incident_id)))
          }
        }
      }
    } catch (err) {
      console.error('Error flagging incident:', err)
      setError(err.message || 'Failed to flag incident')
    } finally {
      setFlaggingIncident(null)
    }
  }

  // Handle responding to an incident (mark as "Help Coming") - can be undone
  const handleRespondToIncident = async (incidentId) => {
    if (!user || !userProfile) return

    try {
      setRespondingIncident(incidentId)

      // Check if volunteer already responded
      const { data: existingResponseData, error: responseCheckError } = await supabase
        .from('responses')
        .select('*')
        .eq('incident_id', incidentId)
        .eq('volunteer_id', user.id)
        .maybeSingle()

      if (responseCheckError && responseCheckError.code !== 'PGRST116') {
        throw responseCheckError
      }

      if (existingResponseData) {
        // User already responded - undo it (remove response)
        const { error: deleteError } = await supabase
          .from('responses')
          .delete()
          .eq('id', existingResponseData.id)

        if (deleteError) throw deleteError

        // Check if there are any other responses for this incident
        const { data: otherResponses } = await supabase
          .from('responses')
          .select('id')
          .eq('incident_id', incidentId)
          .limit(1)

        // If no other responses, set status back to "Reported"
        if (!otherResponses || otherResponses.length === 0) {
          const { error: updateError } = await supabase
            .from('incidents')
            .update({ status: 'Reported' })
            .eq('id', incidentId)

          if (updateError) throw updateError
        }

        // Update user responses set (remove)
        setUserResponses(prev => {
          const newSet = new Set(prev)
          newSet.delete(incidentId)
          return newSet
        })
      } else {
        // Create response record
        const { error: insertError } = await supabase
          .from('responses')
          .insert([
            {
              incident_id: incidentId,
              volunteer_id: user.id
            }
          ])

        if (insertError) throw insertError

        // Update incident status to "Help Coming"
        const { error: updateError } = await supabase
          .from('incidents')
          .update({ status: 'Help Coming' })
          .eq('id', incidentId)

        if (updateError) throw updateError

        // Update user responses set (add)
        setUserResponses(prev => new Set([...prev, incidentId]))
      }

      // Update the selected incident if it's the one being modified
      if (selectedIncident && selectedIncident.id === incidentId) {
        const { data: updatedIncident } = await supabase
          .from('incidents')
          .select('*')
          .eq('id', incidentId)
          .single()
        
        if (updatedIncident) {
          const formattedIncident = {
            ...updatedIncident,
            timeAgo: getTimeAgo(updatedIncident.reported_at),
            distance: userLocation && 
              userLocation.lat != null && 
              userLocation.lng != null && 
              updatedIncident.latitude != null && 
              updatedIncident.longitude != null
              ? Number(calculateDistance(
                  userLocation.lat,
                  userLocation.lng,
                  updatedIncident.latitude,
                  updatedIncident.longitude
                ).toFixed(1))
              : null,
            location: updatedIncident.address || 'Unknown location',
            media_urls: updatedIncident.media_urls || [],
            status: updatedIncident.status || 'Reported',
            flag_real_count: updatedIncident.flag_real_count || 0,
            flag_false_count: updatedIncident.flag_false_count || 0
          }
          setSelectedIncident(formattedIncident)
        }
      }

      // Refetch incidents with pagination
      const offset = (currentPage - 1) * itemsPerPage
      const { data: updatedIncidents } = await supabase
        .from('incidents')
        .select('*')
        .neq('status', 'Completed') // Filter out completed incidents
        .order('reported_at', { ascending: false })
        .range(offset, offset + itemsPerPage - 1)

      if (updatedIncidents) {
        const formattedIncidents = updatedIncidents.map(incident => {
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
      }
    } catch (err) {
      console.error('Error responding to incident:', err)
      setError(err.message || 'Failed to respond to incident')
    } finally {
      setRespondingIncident(null)
    }
  }

  // Check if current user has responded to an incident
  const hasUserResponded = (incidentId) => {
    return userResponses.has(incidentId)
  }

  // Check if current user has flagged an incident
  const getUserFlag = async (incidentId) => {
    if (!user) return null
    const { data } = await supabase
      .from('flags')
      .select('flag_type')
      .eq('incident_id', incidentId)
      .eq('volunteer_id', user.id)
      .single()
    return data?.flag_type || null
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
        
          
          <a href="#" className={`nav-item ${location.pathname === '/my-responses' ? 'active' : ''}`} onClick={(e) => { e.preventDefault(); navigate('/my-responses'); }}>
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
          <h1 className="dashboard-title">Nearby Incidents</h1>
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
            <LoadingSpinner message="Loading incidents..." />
          ) : error ? (
            <div className="error-state">Error: {error}</div>
          ) : incidents.length === 0 ? (
            <div className="empty-state">No incidents found</div>
          ) : (
            <div className="incidents-grid">
              {incidents.map((incident) => (
                <div key={incident.id} className={`incident-card ${getSeverityClass(incident.severity)}`}>
                  <div className="incident-card-top-border"></div>
                  <div className="incident-card-content">
                    <div className="incident-card-header">
                      <div className="incident-icon-wrapper">
                        {getIncidentIcon(incident.severity)}
                      </div>
                      <div className="incident-title-section">
                        <h3 className="incident-title">{incident.title}</h3>
                        <span className={`severity-badge ${getSeverityClass(incident.severity)}`}>
                          {incident.severity || 'Low'}
                        </span>
                      </div>
                    </div>
                    
                    <div className="incident-card-info">
                      <div className="incident-info-item">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
                          <circle cx="12" cy="10" r="3"/>
                        </svg>
                        <span className="info-text">{incident.address || incident.location || 'Unknown location'}</span>
                        {incident.distance != null && (
                          <span className="distance-badge">{incident.distance} km</span>
                        )}
                      </div>
                      
                      <div className="incident-info-item">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <circle cx="12" cy="12" r="10"/>
                          <polyline points="12 6 12 12 16 14"/>
                        </svg>
                        <span className="info-text">{incident.timeAgo}</span>
                      </div>
                      
                      <div className="incident-info-item">
                        <div className="card-flag-counts">
                          <div className="card-flag-item real">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <polyline points="20 6 9 17 4 12"/>
                            </svg>
                            <span>{incident.flag_real_count || 0}</span>
                          </div>
                          <div className="card-flag-item false">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <line x1="18" y1="6" x2="6" y2="18"/>
                              <line x1="6" y1="6" x2="18" y2="18"/>
                            </svg>
                            <span>{incident.flag_false_count || 0}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      className="view-details-btn-modern"
                      onClick={() => setSelectedIncident(incident)}
                    >
                      View Details →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Pagination Controls */}
          {!loading && incidents.length > 0 && totalPages > 1 && (
            <div className="pagination-controls">
              <button
                className="pagination-btn"
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
              >
                Previous
              </button>
              <span className="pagination-info">
                Page {currentPage} of {totalPages} ({totalCount} total)
              </span>
              <button
                className="pagination-btn"
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                disabled={currentPage === totalPages}
              >
                Next
              </button>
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
          
          {/* Your Status */}
          <div className="status-section">
            <div className="status-header">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
              </svg>
              <span className="status-label">Your Status:</span>
            </div>
            <div className="status-toggle-wrapper">
              <label className="toggle-switch">
                <input
                  type="checkbox"
                  checked={userStatus === 'available'}
                  onChange={(e) => handleStatusToggle(e.target.checked)}
                />
                <span className="toggle-slider"></span>
              </label>
              <span className="status-text">
                {userStatus === 'available' ? 'Available' : 'Unavailable'}
              </span>
            </div>
          </div>

          {/* Active Incidents Map */}
          <div className="map-section">
            <h3 className="map-title">Active Incidents Map</h3>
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
                      url: 'http://maps.google.com/mapfiles/ms/icons/red-dot.png'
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
              Markers indicate reported disaster locations. Zoom in for details.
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

      {/* Incident Details Modal */}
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
                {selectedIncident.distance != null && (
                  <div className="detail-row">
                    <span className="detail-label">Distance from you:</span>
                    <span className="detail-value">{selectedIncident.distance} km</span>
                  </div>
                )}
                <div className="detail-row">
                  <span className="detail-label">Reported:</span>
                  <span className="detail-value">{selectedIncident.timeAgo}</span>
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

              {/* Action Buttons in Modal */}
              {selectedIncident.status !== 'Completed' && (
                <div className="modal-actions">
                  <div className="modal-flag-buttons">
                    <button
                      className={`modal-flag-btn flag-real ${flaggingIncident === selectedIncident.id ? 'loading' : ''}`}
                      onClick={() => handleFlagIncident(selectedIncident.id, 'Real')}
                      disabled={flaggingIncident === selectedIncident.id}
                    >
                      {flaggingIncident === selectedIncident.id ? '...' : '✓ Real'}
                    </button>
                    <button
                      className={`modal-flag-btn flag-false ${flaggingIncident === selectedIncident.id ? 'loading' : ''}`}
                      onClick={() => handleFlagIncident(selectedIncident.id, 'False')}
                      disabled={flaggingIncident === selectedIncident.id}
                    >
                      {flaggingIncident === selectedIncident.id ? '...' : '✗ False'}
                    </button>
                  </div>
                  <button
                    className={`modal-help-coming-btn ${userResponses.has(selectedIncident.id) ? 'responded' : ''}`}
                    onClick={() => handleRespondToIncident(selectedIncident.id)}
                    disabled={respondingIncident === selectedIncident.id}
                  >
                    {respondingIncident === selectedIncident.id 
                      ? 'Processing...' 
                      : userResponses.has(selectedIncident.id) 
                        ? '✓ Help Coming (Click to Undo)' 
                        : 'Help Coming'}
                  </button>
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

export default Dashboard



