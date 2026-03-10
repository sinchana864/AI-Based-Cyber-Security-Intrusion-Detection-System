# Profile Image Setup Guide

## Overview

Profile images are now consistently displayed across the entire application, including:

- Registration Page
- Dashboard Sidebar (current user)
- Active Users List (sidebar)
- Chat Window (selected user)
- Account Settings Modal

## How It Works

### 1. **Image Upload & Compression**

When users upload an image during registration or in the Account Settings modal:

- File size is validated (max 15MB)
- Image is automatically compressed to reduce payload size:
  - Max width: 400px
  - Quality: 65% (JPEG)
- Compressed image is converted to base64 data URL

### 2. **Image Storage**

- Compressed base64 image is sent to the server
- Server stores it in MongoDB under the `photo_url` field
- Image persists in the database permanently

### 3. **Image Display Locations**

#### Sidebar - Current User Profile

- **File**: `src/components/dashboard/Sidebar.tsx`
- **Shows**: User's own profile image with name and email
- **Click to Edit**: Opens Account Settings modal

#### Sidebar - Active Users List

- **File**: `src/components/dashboard/Sidebar.tsx`
- **Shows**: Profile images of all active users

#### Chat Window Header

- **File**: `src/components/dashboard/ChatWindow.tsx`
- **Shows**: Selected user's profile image with their phone number

#### Account Settings Modal

- **File**: `src/components/dashboard/UserProfile.tsx`
- **Allows**: Upload new profile image and update other profile fields
- **Updates**: All displays in real-time after saving

#### Registration Page

- **File**: `src/components/auth/RegistrationPage.tsx`
- **Shows**: Photo preview during registration
- **Saves**: Compressed image to database on registration completion

## Profile Update Flow

1. **Registration**:

   - User uploads image → Compressed to base64
   - User completes registration → Image sent to server
   - After registration, user sees their image in Sidebar
   - All active users see this user's image in their lists

2. **Account Settings**:
   - Click profile section in Sidebar → Opens UserProfile modal
   - Upload new image or modify other profile details
   - Click "Save Changes" → Updates database
   - All displays update automatically via context refresh

## Technical Details

### Image Compression Function

```typescript
const compressImage = (
  dataUrl: string,
  quality: number = 0.7
): Promise<string> => {
  // Resizes image to max 400px width
  // Converts to JPEG with 65% quality
  // Returns compressed base64 data URL
};
```

### Database Schema

```javascript
{
  clerk_user_id: String,
  email: String,
  name: String,
  phone_number: String,
  location: String,
  date_of_birth: String,
  gender: String,
  photo_url: String,  // Base64 or data URL
  is_registered: Boolean,
  created_at: Date,
  updated_at: Date
}
```

### API Endpoints

- **POST** `/api/users` - Create user with initial photo_url
- **GET** `/api/users/:clerk_user_id` - Fetch user profile with photo_url
- **PUT** `/api/users/:clerk_user_id` - Update user profile including photo_url
- **GET** `/api/users` - List all registered users with photo_url

## Important Notes

1. **Image Compression**: Images are automatically compressed before upload to keep database size manageable
2. **Fallback Avatar**: If no image is provided, a circular avatar with user's initial is displayed
3. **Real-time Updates**: Profile changes reflect immediately across all components
4. **Phone Validation**: Phone numbers must be exactly 10 digits
5. **CORS**: Server is configured to accept requests from frontend URL

## Testing the Feature

1. **Registration**:

   - Sign up with new account
   - Upload a profile image during registration
   - Verify image appears in sidebar

2. **Active Users**:

   - Create multiple test accounts
   - Register each with different profile images
   - Verify images appear in active users list

3. **Account Settings**:

   - Click profile in sidebar
   - Edit profile or upload new image
   - Click "Save Changes"
   - Verify updates appear across all locations

4. **Chat Window**:
   - Select a user from active users list
   - Verify their profile image appears in chat header

## File Changes Made

### New Files

- `src/components/dashboard/UserProfile.tsx` - Account settings modal component

### Modified Files

- `src/components/auth/RegistrationPage.tsx` - Added image compression
- `src/components/dashboard/Sidebar.tsx` - Added settings button and UserProfile modal integration
- `src/lib/api.ts` - Already supports photo_url field
- `server/index.js` - Already handles photo_url in update endpoint

## Environment Variables Required

```
MONGODB_URI=your_mongodb_connection_string
MONGODB_DB=securechat
PORT=3001
FRONTEND_URL=https://ids-simulation.netlify.app
```

## Deployment Notes

When deploying to production:

1. Ensure MongoDB is properly configured
2. Set FRONTEND_URL to your production frontend URL
3. Images are stored as base64 in MongoDB - consider compression strategies for large databases
4. Consider implementing image CDN for better performance if needed
