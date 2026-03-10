# SecureChat IDS - Intrusion Detection System

A comprehensive real-time chat application demonstrating Man-in-the-Middle attacks and intrusion detection for CSE Final Year Project.

## Features

### Authentication & Registration

- **Clerk Authentication**: Email/password and Google OAuth
- **Complete User Profiles**: Name, DOB, gender, phone, location, photo upload
- **Secure Registration Flow**: Users must complete profile before accessing dashboard

### Real-time Chat

- **Live Messaging**: Socket.io powered real-time communication
- **Multiple Active Users**: Chat with up to 5 active users
- **Media Support**: Camera access, video calls, voice notes
- **Message Tampering Detection**: Visual alerts for modified messages

### Security Dashboard

Four comprehensive simulation modules:

1. **Unauthorized File Access**

   - Simulates detection of unauthorized device access
   - Alerts for Gallery, Documents, Videos, and Files folders
   - Phone number masking for privacy

2. **Suspicious Logins**

   - Login activity monitoring across multiple locations
   - IP address tracking
   - Device fingerprinting
   - Flagged suspicious attempts

3. **Malware Behavior Analysis**

   - Real-time system scanning simulation
   - Terminal-style activity logs
   - Threat detection and classification
   - Critical alert system

4. **Network Anomalies**
   - Man-in-the-Middle attack detection
   - Network path visualization
   - Source-to-destination routing analysis
   - Compromised node identification

### MITM Attack Simulation

- **Message Interception**: Backend intercepts messages in real-time
- **Intelligent Modification**: Multiple attack patterns (number changes, word substitution, etc.)
- **Levenshtein Distance Algorithm**: Calculates message similarity percentage
- **Visual Alerts**: Red alerts showing original vs modified messages
- **Attack Path Visualization**: Shows compromised communication path
- **Toggle Control**: Hacker mode can be enabled/disabled

## Tech Stack

### Frontend

- **React 18** with TypeScript
- **Vite** for blazing fast development
- **Tailwind CSS** for modern styling
- **Clerk** for authentication
- **Socket.io Client** for real-time communication
- **Lucide React** for icons
- **React Router** for navigation

### Backend

- **Node.js** with Express
- **Socket.io** for WebSocket communication
- **MongoDB Atlas** for data storage

### Database Schema

- `user_profiles`: Complete user information
- `chat_messages`: Messages with tampering detection
- `security_logs`: Security event tracking

## Setup Instructions

### Prerequisites

- Node.js 18+ installed
- MongoDB Atlas account (or a MongoDB connection URI)
- Clerk account

### Environment Variables

Create `.env` in project root:

```env
VITE_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
VITE_API_URL=http://localhost:3001/api
VITE_SOCKET_SERVER_URL=http://localhost:3001
```

Create `.env` in server directory:

```env
PORT=3001
FRONTEND_URL=http://localhost:5173
MONGODB_URI=your_mongodb_atlas_connection_string
```

### Installation

1. Install frontend dependencies:

```bash
npm install
```

2. Install server dependencies:

````bash
cd server
npm install
2. Install server dependencies:
```powershell
cd server; npm install
cd ..
````

```bash
cd server
npm start
```

2. In a new terminal, start the frontend:

1. Start the backend server:

```powershell
cd server; npm start
```

npm run dev

```

3. Open http://localhost:5173 in your browser

### Testing MITM Attack

1. Sign up and complete registration
2. Open two browser windows/tabs
3. Sign in with different accounts in each
4. In one window, enable "HACKER MODE" from the sidebar
5. Send a message from the other window
6. Watch the message get intercepted and modified
7. Observe the security alert with similarity analysis

## Deployment

### Backend (Render)

1. Create a new Web Service on Render
2. Connect your GitHub repository
3. Set build command: `cd server && npm install`
4. Set start command: `cd server && npm start`
5. Add environment variables

### Frontend (Vercel/Netlify)

1. Connect your repository
2. Set build command: `npm run build`
3. Set output directory: `dist`
4. Add environment variables

## Security Features

 - **Database security**: Use MongoDB access controls and network rules in Atlas
 - **Authentication**: Clerk handles secure auth tokens
 - **XSS Protection**: React's built-in escaping
 - **CORS Configuration**: Restricted origins
 - **Input Validation**: All user inputs sanitized

## Project Structure

```

securechat-ids/
├── src/
│ ├── components/
│ │ ├── auth/ # Authentication pages
│ │ └── dashboard/ # Main app & security modules
│ ├── context/ # React context providers
│ ├── lib/
│ ├── types/ # TypeScript definitions
│ ├── utils/ # Helper functions
│ └── main.tsx # App entry point
├── server/
│ ├── index.js # Socket.io server
│ └── package.json # Server dependencies
└── README.md

│ ├── lib/ # API & Socket.io clients

## License

Academic project for educational purposes only.

```

```
