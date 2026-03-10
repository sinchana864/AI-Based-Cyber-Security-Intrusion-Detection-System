# SecureChat IDS Server

Socket.io server for real-time chat with Man-in-the-Middle attack simulation.

## Setup

1. Navigate to the server directory:

```bash
cd server
```

2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file based on `.env.example` and add your MongoDB Atlas connection string (`MONGODB_URI`)

4. Start the server:

```bash
npm start
```

For development with auto-reload:

```bash
npm run dev
```

## Features

- Real-time bidirectional chat using Socket.io
- MITM attack simulation with message modification
- Levenshtein distance algorithm for similarity detection
- Message persistence to MongoDB Atlas
- Configurable hacker mode toggle

## Deployment

This server is designed to be deployed on Render.com. The build and start commands are configured in package.json.
