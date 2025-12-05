import { useMemo } from 'react'
import { GoogleMap, useJsApiLoader, Marker } from '@react-google-maps/api'

const libraries = ['places']

const defaultCenter = {
  lat: 39.8283,
  lng: -98.5795
}

function GoogleMapComponent({
  center,
  zoom = 10,
  markers = [],
  onMapClick,
  onMarkerClick,
  mapContainerStyle,
  options = {},
  children
}) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY

  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: apiKey,
    libraries
  })

  const mapOptions = useMemo(
    () => ({
      disableDefaultUI: false,
      zoomControl: true,
      streetViewControl: false,
      mapTypeControl: false,
      fullscreenControl: true,
      ...options
    }),
    [options]
  )

  if (loadError) {
    return <div>Error loading maps</div>
  }

  if (!isLoaded) {
    return <div>Loading maps...</div>
  }

  return (
    <GoogleMap
      mapContainerStyle={mapContainerStyle || { width: '100%', height: '100%' }}
      center={center || defaultCenter}
      zoom={zoom}
      options={mapOptions}
      onClick={onMapClick}
    >
      {markers.map((marker, index) => (
        <Marker
          key={marker.id || index}
          position={marker.position}
          onClick={() => {
            if (onMarkerClick) {
              onMarkerClick(marker)
            }
          }}
          title={marker.title}
          icon={marker.icon}
        />
      ))}
      {children}
    </GoogleMap>
  )
}

export default GoogleMapComponent


