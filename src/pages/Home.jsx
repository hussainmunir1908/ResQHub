import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import '../App.css';


const sectionVariants = {
  hidden: { opacity: 0, y: 50 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
};

function Home() {
  const [currentTestimonial, setCurrentTestimonial] = useState(0)
  const IMGlogo = '/images/logo_tp_black.png'
  const testimonials = [
    {
      text: "I really like this app! The user interface is very user-friendly, and the features are quite useful. It has saved me a lot of time. This website has a beautiful design and is well-optimized for mobile. I appreciate how they display information clearly and concisely.",
      name: "Ashley Wilson",
      rating: 5
    },
    {
      text: "ResQHub has been a game-changer for our community emergency response team. The real-time reporting feature helped us coordinate volunteers effectively during the recent flooding. The map integration is incredibly accurate and the interface is intuitive. Highly recommend to any organization dealing with disaster management!",
      name: "Michael Chen",
      rating: 5
    }
  ]

  const nextTestimonial = () => {
    setCurrentTestimonial((prev) => (prev + 1) % testimonials.length)
  }

  const prevTestimonial = () => {
    setCurrentTestimonial((prev) => (prev - 1 + testimonials.length) % testimonials.length)
  }

  return (
    <div className="app">
      {/* Header */}
      <motion.header
        className="header"
        initial={{ y: -100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <nav>
          <ul className="nav-links">
            <li><a href="#home">Home</a></li>
            <li><Link to="/about">About Us</Link></li>
          </ul>
        </nav>
        <img src={IMGlogo} alt="ResQHub Logo" className="logo" />
        <Link to="/login">
          <button className="login-btn">Login / Signup</button>
        </Link>
      </motion.header>

      {/* Hero Section */}
      <motion.section
        className="hero"
        id="home"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.3 }}
      >
        <div className="hero-content">
          <h1>Empowering Communities in Times of Crisis</h1>
          <p>A trusted platform for real-time disaster response and volunteer coordination. Together, we build resilience.</p>
          <div className="hero-buttons">
              <Link to="/login">
                <button className="btn-primary">Login / Signup</button>
              </Link>
              <Link to="/about">
                <button type="button" className="btn-secondary">Learn More</button>
              </Link>
            </div>
        </div>
      </motion.section>

      {/* Features Section */}
      <motion.section
        className="features"
        id="features"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.3 }}
      >
        <h2>Our Features</h2>
        <p className="features-description">
          ResQHub provides essential tools for effective disaster management, connecting those in need with those who can help.
        </p>
        <div className="features-grid">
          <motion.div className="feature-card">
            <div className="feature-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polyline>
              </svg>
            </div>
            <h3>Real-time Disaster Reporting</h3>
            <p>Report incidents instantly and share critical updates, ensuring timely response from authorities and volunteers. Empower communities to act fast.</p>
          </motion.div>
          <motion.div className="feature-card">
            <div className="feature-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
              </svg>
            </div>
            <h3>Volunteer Coordination</h3>
            <p>Connect with dedicated volunteers and coordinate relief efforts efficiently. Streamline communication and resource allocation to those in need.</p>
          </motion.div>
          <motion.div className="feature-card">
            <div className="feature-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                <circle cx="12" cy="10" r="3"></circle>
              </svg>
            </div>
            <h3>Google Maps Integration</h3>
            <p>Visualize disaster zones and aid distribution points on an interactive map. Navigate affected areas and deploy resources strategically with precision.</p>
          </motion.div>
        </div>
      </motion.section>

      {/* Testimonials Section */}
      <motion.section
        className="testimonials"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.3 }}
      >
        <h2>Testimonials</h2>
        <div className="testimonial-content">
          <div className="quote-icon">"</div>
          <div className="testimonial-slide">
            <p className="testimonial-text">
              {testimonials[currentTestimonial].text}
            </p>
            <div className="testimonial-author">
              <div className="author-avatar">
                <svg width="60" height="60" viewBox="0 0 24 24" fill="#ddd">
                  <circle cx="12" cy="12" r="12"/>
                  <circle cx="12" cy="10" r="4" fill="#999"/>
                  <path d="M6 20c0-3.314 2.686-6 6-6s6 2.686 6 6" fill="#999"/>
                </svg>
              </div>
              <div>
                <div className="author-name">{testimonials[currentTestimonial].name}</div>
                <div className="author-rating">{"★".repeat(testimonials[currentTestimonial].rating)}</div>
              </div>
            </div>
          </div>
          <div className="testimonial-navigation">
            <button className="nav-arrow" onClick={prevTestimonial}>←</button>
            <div className="testimonial-dots">
              {testimonials.map((_, index) => (
                <span
                  key={index}
                  className={`dot ${index === currentTestimonial ? 'active' : ''}`}
                  onClick={() => setCurrentTestimonial(index)}
                />
              ))}
            </div>
            <button className="nav-arrow" onClick={nextTestimonial}>→</button>
          </div>
        </div>
      </motion.section>

      {/* Join ResQHub Section */}
      <motion.section
        className="join-section"
        variants={sectionVariants}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.3 }}
      >
        <h2>Join ResQHub Today</h2>
        <p>Become a part of our growing community committed to disaster preparedness and relief. Make a difference when it matters most.</p>
        <Link to="/login">
          <button className="btn-primary">Get Started Now</button>
        </Link>
      </motion.section>

      {/* Footer */}
      <footer className="footer">
        <div className="footer-content">
          <div className="footer-section">
            <p>© 2025 ResQHub - Disaster Help System. All rights reserved.</p>
          </div>
          <div className="footer-section">
            <h3>Quick Links</h3>
            <a href="#home">Home</a>
            <Link to="/about">About Us</Link>
            <a href="#contact">Contact</a>
            <a href="#privacy">Privacy Policy</a>
          </div>
          <div className="footer-section">
            <h3>Contact Us</h3>
            <p>Email: info@resqhub-disasterhelpsystem.com</p>
            <p>Phone: +92 (0337) 5613-789</p>
          </div>
        </div>
        <div className="footer-bottom">
          <p>© 2025 ResQHub - Disaster Help System. All rights reserved.</p>
        </div>
      </footer>
    </div>
  )
}

export default Home;

