# Project Raksha – AI-Powered Personal Safety Application

## Overview

Project Raksha is an AI-powered personal safety application designed to provide immediate assistance during emergency situations. It combines intelligent AI assistance, real-time location tracking, emergency alerts, and innovative activation mechanisms to enhance personal safety.

The application aims to make emergency assistance faster, smarter, and more accessible through modern technologies.

## Project Objectives

The primary objective of Project Raksha is to develop a reliable and accessible personal safety platform that helps individuals seek emergency assistance quickly, even in situations where manually accessing their phones may not be possible.

## Key Features

- **Emergency SOS:** Quickly trigger emergency alerts during dangerous situations.
- **Volume Button Activation:** Activate emergency assistance using physical volume buttons.
- **Shake Detection:** Detect phone shaking as an alternative emergency trigger.
- **Live Location Tracking:** Share geographical location using integrated mapping services.
- **Dead-Zone SMS Fallback:** Provide an alternative emergency communication mechanism when internet connectivity is unavailable.
- **AI-Powered Assistance:** Integrate Google Gemini AI for intelligent safety-related assistance.
- **Multilingual Support:** Improve accessibility through multiple language support.
- **Offline Capabilities:** Support essential safety functionality in limited connectivity environments.

## Technology Stack

### Frontend
- Next.js (App Router)
- React.js 18
- Tailwind CSS
- Lucide React Icons

### Backend and Database
- Firebase Authentication
- Firebase Realtime Database

### Artificial Intelligence
- Google Gemini 2.5 Flash

### Maps and Location Services
- Leaflet.js
- OpenStreetMap
- Overpass API

### Mobile Application
- Capacitor

## System Architecture

Project Raksha follows a modern application architecture consisting of the following components:

1. **User Interface:** Developed using Next.js, React.js, and Tailwind CSS.
2. **Authentication:** Firebase Authentication manages user authentication.
3. **Database:** Firebase Realtime Database manages application data.
4. **AI Integration:** Google Gemini provides intelligent AI-powered assistance.
5. **Location Services:** Leaflet.js and OpenStreetMap provide map-based location functionality.
6. **Mobile Integration:** Capacitor enables mobile application capabilities.

## Getting Started

### Prerequisites

Ensure that the following tools are installed:

- Node.js
- npm
- Git

### Installation

**1. Clone the repository**

```bash
git clone YOUR_REPOSITORY_URL
```

**2. Navigate to the project directory**

```bash
cd Project-Raksha
```

**3. Install dependencies**

```bash
npm install
```

**4. Configure environment variables**

Create a `.env.local` file in the project root directory and configure the required Firebase and Gemini API credentials.

```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_DATABASE_URL=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
GEMINI_API_KEY=
```

Use the exact environment variable names configured in your application.

**5. Start the development server**

```bash
npm run dev
```

Open the following address in your browser:

```text
http://localhost:3000
```

## Future Enhancements

- Integration with emergency response services.
- Improved AI-based threat detection.
- Enhanced real-time location sharing.
- Wearable device integration.
- Advanced emergency contact management.
- Improved offline emergency communication.

## Project Information

| Attribute | Details |
|---|---|
| Project Name | Project Raksha |
| Project Type | Hackathon Project |
| Domain | Artificial Intelligence and Personal Safety |
| Batch Year | 2028 |
| Department | Computer Science and Business Systems |
| Institution | BMS College of Engineering |

## Contributors

Developed as an initiative to explore how Artificial Intelligence and modern mobile technologies can contribute to personal safety.

## License

This project is developed for academic and educational purposes.
