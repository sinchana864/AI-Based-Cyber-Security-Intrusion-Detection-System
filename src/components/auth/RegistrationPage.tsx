import { useState } from "react";
import { useUser } from "@clerk/clerk-react";
import { api } from "../../lib/api";
import { useApp } from "../../context/AppContext";
import { Camera, Upload } from "lucide-react";

export default function RegistrationPage() {
  const { user } = useUser();
  const { refreshUserProfile, setIsRegistrationComplete } = useApp();
  const [loading, setLoading] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string>(
    user?.imageUrl || ""
  );
  const [formData, setFormData] = useState({
    name: user?.fullName || "",
    date_of_birth: "",
    gender: "",
    phone_number: "",
    location: "",
    photo_url: user?.imageUrl || "",
  });

  const compressImage = (
    dataUrl: string,
    quality: number = 0.7
  ): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = dataUrl;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }

        // Set canvas size with max width of 400px to reduce file size
        const maxWidth = 400;
        const scale = maxWidth / img.width;
        canvas.width = maxWidth;
        canvas.height = img.height * scale;

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL("image/jpeg", quality);
        resolve(compressed);
      };
      img.onerror = () => {
        resolve(dataUrl);
      };
    });
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Check file size: 15MB = 15 * 1024 * 1024 bytes
      const MAX_SIZE = 15 * 1024 * 1024;
      if (file.size > MAX_SIZE) {
        alert(
          `Image size is ${(file.size / (1024 * 1024)).toFixed(
            2
          )}MB. Maximum allowed is 15MB.`
        );
        return;
      }

      const reader = new FileReader();
      reader.onloadend = async () => {
        const result = reader.result as string;
        // Compress the image to reduce payload size
        const compressed = await compressImage(result, 0.65);
        setPhotoPreview(result);
        // Store the compressed base64 image for submission
        setFormData((prev) => ({ ...prev, photo_url: compressed }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    // Validate phone number: must be exactly 10 digits
    const pn = String(formData.phone_number || "").replace(/\D/g, "");
    if (pn.length !== 10) {
      alert(
        "Please enter a valid 10-digit phone number before completing registration."
      );
      return;
    }

    setLoading(true);

    try {
      // Use uploaded image if available, otherwise use Clerk's imageUrl
      const updateData = {
        name: formData.name,
        date_of_birth: formData.date_of_birth,
        gender: formData.gender,
        phone_number: formData.phone_number,
        location: formData.location,
        photo_url: formData.photo_url || user?.imageUrl || "", // Use uploaded image or Clerk's
        is_registered: true,
      };

      await api.updateUser(user.id, updateData);

      await refreshUserProfile();
      setIsRegistrationComplete(true);
    } catch (error) {
      console.error("Error completing registration:", error);
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      alert(`Failed to complete registration: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-xs sm:max-w-lg md:max-w-2xl bg-white rounded-lg sm:rounded-2xl shadow-2xl p-4 sm:p-6 md:p-8">
        <div className="text-center mb-6 sm:mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-800 mb-2">
            Complete Your Profile
          </h1>
          <p className="text-xs sm:text-sm md:text-base text-slate-600">
            Please provide your information to continue
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-6">
          <div className="flex justify-center mb-4 sm:mb-6">
            <div className="relative">
              <div className="w-24 sm:w-32 h-24 sm:h-32 rounded-full overflow-hidden bg-slate-200 border-4 border-blue-500">
                {photoPreview ? (
                  <img
                    src={photoPreview}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Camera className="w-8 sm:w-12 h-8 sm:h-12 text-slate-400" />
                  </div>
                )}
              </div>
              <label className="absolute bottom-0 right-0 bg-blue-500 text-white p-1.5 sm:p-2 rounded-full cursor-pointer hover:bg-blue-600 transition">
                <Upload className="w-4 sm:w-5 h-4 sm:h-5" />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-2">
                Full Name
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                className="w-full px-3 sm:px-4 py-2 sm:py-3 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-2">
                Date of Birth
              </label>
              <input
                type="date"
                required
                value={formData.date_of_birth}
                onChange={(e) =>
                  setFormData({ ...formData, date_of_birth: e.target.value })
                }
                max={new Date().toISOString().split("T")[0]}
                className="w-full px-3 sm:px-4 py-2 sm:py-3 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-2">
                Gender
              </label>
              <select
                required
                value={formData.gender}
                onChange={(e) =>
                  setFormData({ ...formData, gender: e.target.value })
                }
                className="w-full px-3 sm:px-4 py-2 sm:py-3 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select Gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="prefer-not-to-say">Prefer not to say</option>
              </select>
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-2">
                Phone Number
              </label>
              <input
                type="tel"
                required
                value={formData.phone_number}
                onChange={(e) => {
                  // accept only digits and limit to 10 characters
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                  setFormData({ ...formData, phone_number: digits });
                }}
                className="w-full px-3 sm:px-4 py-2 sm:py-3 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Enter 10-digit phone number"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-2">
                Location
              </label>
              <input
                type="text"
                required
                value={formData.location}
                onChange={(e) =>
                  setFormData({ ...formData, location: e.target.value })
                }
                className="w-full px-3 sm:px-4 py-2 sm:py-3 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="City, Country"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-2.5 sm:py-4 text-sm sm:text-base rounded-lg font-semibold hover:bg-blue-700 transition disabled:bg-slate-400 disabled:cursor-not-allowed"
          >
            {loading ? "Completing Registration..." : "Complete Registration"}
          </button>
        </form>
      </div>
    </div>
  );
}
