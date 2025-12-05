import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import './AboutUsPage.css';

// --- Animation Variants ---
const sectionVariants = {
  hidden: { opacity: 0, y: 50 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
};

const cardVariants = {
  hidden: { opacity: 0, scale: 0.9 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.5 } },
};

// --- Header Component ---
const Header = () => {
  const IMGlogo = '/images/logo_tp_black.png';
  return (
    <motion.header
      className="header"
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5 }}
    >
      <nav>
        <ul className="nav-links">
          <li><Link to="/">Home</Link></li>
          <li><Link to="/about">About Us</Link></li>
        </ul>
      </nav>
      <img src={IMGlogo} alt="ResQHub Logo" className="logo" />
      <Link to="/login">
        <button className="login-btn">Login / Signup</button>
      </Link>
    </motion.header>
  );
};

// --- AboutSection Component ---
const AboutSection = () => {
  return (
    <motion.section
      className="about-section"
      variants={sectionVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.3 }}
    >
      <h1 className="about-title">About ResQHub</h1>
      <p className="about-description">
        ResQHub is dedicated to revolutionizing disaster response through technology. Our platform connects
        those in need with compassionate volunteers, providing real-time information and coordination
        during emergencies. We believe in the power of community and technology to save lives and
        rebuild communities faster.
      </p>
    </motion.section>
  );
};

// --- VisionMissionSection Component ---
const VisionMissionSection = () => {
  return (
    <motion.section
      className="vision-mission-section"
      variants={sectionVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.3 }}
    >
      <div className="vision-container">
        <h2 className="section-subheading">Our Vision</h2>
        <div className="vision-box">
          <p>
            To foster a global community where technology empowers rapid, effective, and compassionate
            disaster response, minimizing suffering and accelerating recovery for all.
          </p>
        </div>
      </div>

      <div className="mission-container">
        <h2 className="section-subheading">Our Mission</h2>
        <p>
          ResQHub's mission is to develop and deploy an intuitive, real-time communication and
          coordination platform that connects individuals affected by disasters with a network of
          dedicated volunteers and essential resources.
        </p>
        <p>
          We are committed to providing reliable tools that facilitate swift aid delivery,
          information dissemination, and community support during crises.
        </p>
        <p>
          Through strategic partnerships and continuous innovation, we strive to enhance the resilience
          of communities worldwide, ensuring that help is always within reach when it's needed most.
        </p>
      </div>
    </motion.section>
  );
};

// --- TeamSection Component ---
const teamMembers = [
    {
      name: 'Hussain Munir',
      role: 'Project Lead and Front-end Developer',
      image: '/images/hussain_image.jpg',
    },
    {
      name: 'Muhammad Akram',
      role: 'UI/UX designer',
      image: '/images/akram_image.jpg',
    },
    {
      name: 'Muhammad Sufyan',
      role: 'Database Handler',
      image: '/images/sufyan_image.jpg',
    },
];

const TeamSection = () => {
  return (
    <motion.section
      className="team-section"
      variants={sectionVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.2 }}
    >
      <h2 className="team-heading">MEET OUR TEAM</h2>
      <div className="team-cards-container">
        {teamMembers.map((member, index) => (
          <motion.div
            className="team-member-card"
            key={index}
            variants={cardVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.5 }}
            transition={{ delay: index * 0.2 }}
          >
            <img src={member.image} alt={member.name} className="team-member-image" />
            <h3 className="team-member-name">{member.name}</h3>
            <p className="team-member-role">{member.role}</p>
          </motion.div>
        ))}
      </div>
    </motion.section>
  );
};

// --- Footer Component ---
const Footer = () => {
  return (
    <footer className="footer">
      <div className="footer-content">
        <div className="footer-section">
          <h3>ResQHub</h3>
          <p>© 2025 ResQHub. All rights reserved.</p>
        </div>
        <div className="footer-section">
          <h3>Quick Links</h3>
          <Link to="/">Home</Link>
          <Link to="/about">About Us</Link>
          <a href="#contact">Contact</a>
          <a href="#privacy">Privacy Policy</a>
        </div>
        <div className="footer-section">
          <h3>Contact Us</h3>
          <p>Email: info@resqhub.com</p>
          <p>Phone: +92 (337) 561-3789</p>
        </div>
      </div>
      <div className="footer-bottom">
        <p>Disaster Response, Reimagined.</p>
      </div>
    </footer>
  );
};

// --- Main AboutUsPage Component ---
const AboutUsPage = () => {
  useEffect(() => {
    document.body.classList.add('about-us-body');
    return () => {
      document.body.classList.remove('about-us-body');
    };
  }, []);

  return (
    <div className="about-us-page">
      <Header />
      <main>
        <AboutSection />
        <VisionMissionSection />
        <TeamSection />
      </main>
      <Footer />
    </div>
  );
};

export default AboutUsPage;
