import { X, AlertTriangle } from "lucide-react";
import { SecurityAlert as SecurityAlertType } from "../../types";

interface SecurityAlertProps {
  alert: SecurityAlertType;
  onClose: () => void;
}

export default function SecurityAlert({ alert, onClose }: SecurityAlertProps) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-2 sm:p-4">
      <div
        className={`bg-white rounded-lg sm:rounded-xl shadow-2xl w-full max-w-xs sm:max-w-sm md:max-w-md p-3 sm:p-4 md:p-6 border-4 max-h-[95vh] sm:max-h-[90vh] overflow-y-auto ${
          alert.type === "danger" ? "border-red-600" : "border-yellow-500"
        }`}
      >
        <div className="flex items-start justify-between mb-4 gap-2">
          <div className="flex items-center space-x-2 sm:space-x-3">
            <div
              className={`p-2 sm:p-3 rounded-full ${
                alert.type === "danger" ? "bg-red-100" : "bg-yellow-100"
              }`}
            >
              <AlertTriangle
                className={`w-6 h-6 sm:w-8 sm:h-8 ${
                  alert.type === "danger" ? "text-red-600" : "text-yellow-600"
                }`}
              />
            </div>
            <div>
              <h2
                className={`text-lg sm:text-2xl font-bold ${
                  alert.type === "danger" ? "text-red-700" : "text-yellow-700"
                }`}
              >
                {alert.title}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition flex-shrink-0"
          >
            <X className="w-5 h-5 sm:w-6 sm:h-6" />
          </button>
        </div>

        <div className="space-y-3 sm:space-y-4 text-sm sm:text-base">
          <p className="text-slate-700">{alert.message}</p>

          {alert.path && (
            <div className="bg-slate-100 p-3 sm:p-4 rounded-lg">
              <p className="text-xs sm:text-sm font-semibold text-slate-600 mb-2">
                Attack Path:
              </p>
              <p className="text-xs sm:text-sm text-slate-800 font-mono break-all">
                {alert.path}
              </p>
            </div>
          )}

          {alert.originalMessage && alert.modifiedMessage && (
            <div className="grid grid-cols-1 gap-3 sm:gap-4">
              <div className="bg-green-50 border-2 border-green-500 p-3 sm:p-4 rounded-lg">
                <p className="text-xs sm:text-sm font-semibold text-green-700 mb-2">
                  Original Message:
                </p>
                <p className="text-xs sm:text-sm text-slate-800">
                  {alert.originalMessage}
                </p>
              </div>

              <div className="bg-red-50 border-2 border-red-500 p-3 sm:p-4 rounded-lg">
                <p className="text-xs sm:text-sm font-semibold text-red-700 mb-2">
                  Modified Message:
                </p>
                <p className="text-xs sm:text-sm text-slate-800">
                  {alert.modifiedMessage}
                </p>
              </div>
            </div>
          )}

          {alert.similarityScore !== undefined && (
            <div className="bg-slate-100 p-3 sm:p-4 rounded-lg">
              <p className="text-xs sm:text-sm font-semibold text-slate-600 mb-2">
                Similarity Analysis:
              </p>
              <div className="flex items-center space-x-2 sm:space-x-3">
                <div className="flex-1 bg-slate-200 rounded-full h-3 sm:h-4 overflow-hidden">
                  <div
                    className={`h-full ${
                      alert.similarityScore > 80
                        ? "bg-green-500"
                        : alert.similarityScore > 60
                        ? "bg-yellow-500"
                        : "bg-red-500"
                    }`}
                    style={{ width: `${alert.similarityScore}%` }}
                  />
                </div>
                <span className="font-bold text-slate-800 text-xs sm:text-sm">
                  {alert.similarityScore.toFixed(2)}%
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-600 mt-2">
                {alert.similarityScore < 70 &&
                  "High probability of tampering detected!"}
                {alert.similarityScore >= 70 &&
                  alert.similarityScore < 90 &&
                  "Moderate changes detected"}
                {alert.similarityScore >= 90 && "Minor modifications detected"}
              </p>
            </div>
          )}
        </div>

        <button
          onClick={onClose}
          className={`w-full mt-4 sm:mt-6 py-2 sm:py-3 text-sm sm:text-base rounded-lg font-semibold text-white transition ${
            alert.type === "danger"
              ? "bg-red-600 hover:bg-red-700"
              : "bg-yellow-600 hover:bg-yellow-700"
          }`}
        >
          Acknowledge
        </button>
      </div>
    </div>
  );
}
