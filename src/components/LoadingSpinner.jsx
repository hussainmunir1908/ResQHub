import './LoadingSpinner.css'

function LoadingSpinner({ message = 'Loading...' }) {
  const IMGlogo = '/images/logo_tp_black.png'

  return (
    <div className="loading-container">
      <div className="loading-content">
        <img src={IMGlogo} alt="ResQHub Logo" className="loading-logo" />
        {message && <p className="loading-message">{message}</p>}
      </div>
    </div>
  )
}

export default LoadingSpinner



