# ResQHub

ResQHub is a modern web application designed to facilitate emergency response and coordination. Built with React and Vite, it leverages real-time data and mapping technologies to streamline rescue operations.

[**Live Demo**](https://resqhub-three.vercel.app)

## Features

- **Real-time Mapping**: Integrated with `@react-google-maps/api` for precise location tracking.
- **Backend Service**: Powered by **Supabase** for secure authentication and real-time database capabilities.
- **Modern UI**: Styled with `framer-motion` for smooth animations and a responsive design.
- **Fast Development**: Built on top of **Vite** for lightning-fast HMR and building.

## Tech Stack

- **Frontend**: React, React Router DOM
- **Build Tool**: Vite
- **Database & Auth**: Supabase
- **Maps**: Google Maps API
- **Styling/Animation**: Framer Motion

## Getting Started

### Prerequisites

Ensure you have Node.js installed on your machine.

### Installation

1.  Clone the repository:
    ```bash
    git clone https://github.com/hussainmunir1908/ResQHub.git
    ```

2.  Navigate to the project directory:
    ```bash
    cd ResQHub
    ```

3.  Install dependencies:
    ```bash
    npm install
    ```

4.  Start the development server:
    ```bash
    npm run dev
    ```

## Configuration

Create a `.env` file in the root directory and add your environment variables (e.g., Supabase URL, Anon Key, Google Maps API Key).

## License

[MIT](https://choosealicense.com/licenses/mit/)
