import React from "react";
import { X } from "lucide-react";
import { UserProfile } from "../../types";

interface UserDetailsProps {
  user: UserProfile;
  onClose: () => void;
}

export default function UserDetails({ user, onClose }: UserDetailsProps) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 rounded-full overflow-hidden bg-slate-200 border-2 border-slate-300">
              {user.photo_url ? (
                <img
                  src={user.photo_url}
                  alt={user.name || "User"}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white bg-blue-500">
                  {user.name?.[0] || "U"}
                </div>
              )}
            </div>
            <div>
              <h3 className="text-lg font-semibold text-slate-800">
                {user.name}
              </h3>
              <p
                className={`text-sm ${
                  (user as any).online ? "text-green-600" : "text-slate-500"
                }`}
              >
                {(user as any).online ? "Online" : "Offline"}
                {user.phone_number ? ` · ${user.phone_number}` : ""}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-500 hover:text-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3">
          <div>
            <p className="text-xs text-slate-500">Email</p>
            <p className="text-sm text-slate-800">{user.email}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Location</p>
            <p className="text-sm text-slate-800">{user.location || "-"}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Date joined</p>
            <p className="text-sm text-slate-800">
              {user.created_at
                ? new Date(user.created_at).toLocaleString()
                : "-"}
            </p>
          </div>
        </div>

        <div className="mt-6 text-right">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
