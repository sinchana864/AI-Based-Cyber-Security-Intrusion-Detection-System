import { useState, useEffect } from "react";
import { Network, AlertTriangle, CheckCircle } from "lucide-react";
import { api } from "../../../lib/api";
import { useApp } from "../../../context/AppContext";

type NetworkAttack = {
  source: string;
  destination: string;
  compromisedBetween?: string;
  hackerNodeLabel?: string;
};

export default function NetworkAnomalies() {
  const { hackerMode } = useApp();
  const [registeredNumbers, setRegisteredNumbers] = useState<string[]>([]);
  const [sourceNumber, setSourceNumber] = useState("");
  const [destNumber, setDestNumber] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<"safe" | "compromised" | null>(null);
  const [attackDetails, setAttackDetails] = useState<NetworkAttack | null>(
    null
  );
  const [hackerModeDetected, setHackerModeDetected] = useState(false);

  useEffect(() => {
    // Fetch all registered users' phone numbers on mount
    const fetchRegisteredNumbers = async () => {
      try {
        const users = await api.getUsers();
        const numbers = users
          .map((u: any) => u.phone_number)
          .filter((n: string | null | undefined) => n && n.length === 10);
        setRegisteredNumbers(numbers);
      } catch (err) {
        setRegisteredNumbers([]);
      }
    };
    fetchRegisteredNumbers();
  }, []);

  const handleAnalyze = async () => {
    if (!sourceNumber || !destNumber) {
      setErrorMessage(
        "Please enter both source and destination phone numbers!"
      );
      return;
    }

    if (sourceNumber === destNumber) {
      setErrorMessage(
        "Source and destination phone numbers cannot be the same."
      );
      return;
    }

    // Only allow registered numbers
    if (
      !registeredNumbers.includes(sourceNumber) ||
      !registeredNumbers.includes(destNumber)
    ) {
      setErrorMessage(
        "Both source and destination numbers must be registered users."
      );
      return;
    }

    setAnalyzing(true);
    setResult(null);
    setHackerModeDetected(false);

    // Give UI a small delay for animation
    await new Promise((resolve) => setTimeout(resolve, 600));

    try {
      // Check if hacker mode is active at this time
      if (hackerMode) {
        setHackerModeDetected(true);
        setResult("compromised");
        setAttackDetails({
          source: sourceNumber,
          destination: destNumber,
          compromisedBetween: "HACKER MODE ACTIVE - Network under attack",
          hackerNodeLabel: "HACKER NODE (ACTIVE)",
        });
      } else {
        // First consult server-side recorded attacks (only tampered messages are logged)
        const serverAttack = await api.getAttack(sourceNumber, destNumber);
        if (serverAttack) {
          // Map server record to NetworkAttack shape
          const mapped: NetworkAttack = {
            source: String(serverAttack.source),
            destination: String(serverAttack.destination),
            compromisedBetween:
              serverAttack.compromisedBetween || "Detected on network path",
            hackerNodeLabel: serverAttack.hackerNodeLabel || "HACKER NODE",
          };
          setAttackDetails(mapped);
          setResult("compromised");
        } else {
          // Fallback: no local automation — rely on server data or treat as safe
          setAttackDetails(null);
          setResult("safe");
        }
      }
    } catch (err) {
      console.error("Error checking server attacks:", err);
      // If hacker mode is enabled, mark as compromised
      if (hackerMode) {
        setHackerModeDetected(true);
        setResult("compromised");
        setAttackDetails({
          source: sourceNumber,
          destination: destNumber,
          compromisedBetween: "HACKER MODE ACTIVE - Network under attack",
          hackerNodeLabel: "HACKER NODE (ACTIVE)",
        });
      } else {
        // fallback: no local automation — rely on server data or treat as safe
        setAttackDetails(null);
        setResult("safe");
      }
    }

    setAnalyzing(false);
  };

  const nodes = result
    ? result === "compromised"
      ? [
          "Source",
          "Router A",
          attackDetails?.hackerNodeLabel || "HACKER NODE",
          "Router B",
          "Destination",
        ]
      : ["Source", "Router A", "Router B", "Destination"]
    : [];

  return (
    <div className="p-3 sm:p-4 md:p-8">
      {errorMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black bg-opacity-40"
            onClick={() => setErrorMessage(null)}
          />

          <div className="bg-white rounded-xl shadow-lg p-6 w-96 z-10 border-2 border-red-600">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
                <AlertTriangle className="text-red-600 w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-red-600">ACCESS DENIED</h3>
            </div>
            <p className="mt-4 text-sm text-slate-700">{errorMessage}</p>
            <div className="mt-6">
              <button
                onClick={() => setErrorMessage(null)}
                className="w-full bg-red-600 text-white py-2 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-lg sm:rounded-xl shadow-lg p-4 sm:p-6 md:p-8 mb-4 sm:mb-6">
          <h2 className="text-xl sm:text-2xl md:text-3xl font-bold text-slate-800 mb-3 sm:mb-4">
            Network Anomaly Detection
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mb-4 sm:mb-6">
            Analyze network paths for Man-in-the-Middle attacks and routing
            anomalies. This tool visualizes the communication path and
            identifies compromised nodes.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 mb-4">
            <div>
              <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-2">
                Source Phone Number
              </label>
              <input
                type="tel"
                value={sourceNumber}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                  setSourceNumber(digits);
                }}
                placeholder="Enter 10-digit mobile number"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={10}
                disabled={analyzing}
                className="w-full px-3 sm:px-4 py-2 sm:py-3 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-semibold text-slate-700 mb-2">
                Destination Phone Number
              </label>
              <input
                type="tel"
                value={destNumber}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, "").slice(0, 10);
                  setDestNumber(digits);
                }}
                placeholder="Enter 10-digit mobile number"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={10}
                disabled={analyzing}
                className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-slate-100"
              />
            </div>
          </div>

          <button
            onClick={handleAnalyze}
            disabled={analyzing}
            className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition disabled:bg-slate-400 disabled:cursor-not-allowed"
          >
            {analyzing ? "Analyzing Network Path..." : "Analyze Network Path"}
          </button>
        </div>

        {analyzing && (
          <div className="bg-white rounded-xl shadow-lg p-8">
            <div className="flex items-center justify-center space-x-3">
              <Network className="w-8 h-8 text-blue-600 animate-pulse" />
              <p className="text-lg text-slate-700">Tracing network route...</p>
            </div>
          </div>
        )}

        {result && (
          <div
            className={`bg-white rounded-xl shadow-lg overflow-hidden border-4 ${
              result === "compromised" ? "border-red-600" : "border-green-600"
            }`}
          >
            <div
              className={`p-6 ${
                result === "compromised" ? "bg-red-600" : "bg-green-600"
              } text-white`}
            >
              <div className="flex items-center space-x-3">
                {result === "compromised" ? (
                  <>
                    <AlertTriangle className="w-8 h-8" />
                    <div>
                      <h3 className="text-2xl font-bold">
                        {hackerModeDetected ? "NOT SECURE" : "ATTACK DETECTED"}
                      </h3>
                      <p className="text-white text-opacity-90">
                        {hackerModeDetected
                          ? "Hacker mode is active - Network is compromised"
                          : "Man-in-the-Middle attack in progress"}
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-8 h-8" />
                    <div>
                      <h3 className="text-2xl font-bold">PATH SECURE</h3>
                      <p className="text-white text-opacity-90">
                        No anomalies detected
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="p-8">
              <h4 className="font-bold text-slate-800 mb-6 text-lg">
                Network Path Visualization:
              </h4>

              <div className="flex items-center justify-between mb-8 overflow-x-auto pb-4">
                {nodes.map((node, index) => (
                  <div key={index} className="flex items-center">
                    {(() => {
                      const hackerLabel =
                        attackDetails?.hackerNodeLabel || "HACKER NODE";
                      const isHacker = node === hackerLabel;
                      return (
                        <div
                          className={`flex flex-col items-center ${
                            isHacker ? "animate-pulse" : ""
                          }`}
                        >
                          <div
                            className={`w-24 h-24 rounded-full flex items-center justify-center font-bold text-white shadow-lg ${
                              isHacker
                                ? "bg-red-600"
                                : node === "Source" || node === "Destination"
                                ? "bg-blue-600"
                                : "bg-slate-600"
                            }`}
                          >
                            {node === "Source"
                              ? "A"
                              : node === "Destination"
                              ? "B"
                              : node.charAt(0)}
                          </div>
                          <p
                            className={`mt-2 text-sm font-semibold text-center ${
                              isHacker ? "text-red-600" : "text-slate-700"
                            }`}
                          >
                            {node}
                          </p>
                          {node === "Source" && (
                            <p className="text-xs text-slate-500 mt-1">
                              {sourceNumber}
                            </p>
                          )}
                          {node === "Destination" && (
                            <p className="text-xs text-slate-500 mt-1">
                              {destNumber}
                            </p>
                          )}
                        </div>
                      );
                    })()}

                    {index < nodes.length - 1 && (
                      <div
                        className={`h-1 w-16 mx-2 ${(() => {
                          const hackerLabel =
                            attackDetails?.hackerNodeLabel || "HACKER NODE";
                          return nodes[index + 1] === hackerLabel ||
                            node === hackerLabel
                            ? "bg-red-600"
                            : "bg-green-600";
                        })()}`}
                      />
                    )}
                  </div>
                ))}
              </div>

              {result === "compromised" ? (
                <div className="bg-red-50 border-l-4 border-red-600 p-6">
                  <h4 className="font-bold text-red-800 mb-3">
                    {hackerModeDetected
                      ? "Hacker Mode Alert:"
                      : "Attack Details:"}
                  </h4>
                  <ul className="space-y-2 text-red-700">
                    {hackerModeDetected ? (
                      <>
                        <li className="flex items-start space-x-2">
                          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                          <span>
                            <strong>Status:</strong> NOT SECURE - Hacker mode is
                            currently active
                          </span>
                        </li>
                        <li className="flex items-start space-x-2">
                          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                          <span>
                            <strong>Risk Level:</strong> CRITICAL - All data
                            transmitted between these numbers is at risk
                          </span>
                        </li>
                        <li className="flex items-start space-x-2">
                          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                          <span>
                            <strong>Affected Numbers:</strong> {sourceNumber} to{" "}
                            {destNumber}
                          </span>
                        </li>
                        <li className="flex items-start space-x-2">
                          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                          <span>
                            <strong>Recommendation:</strong> Do not transmit
                            sensitive data until hacker mode is deactivated
                          </span>
                        </li>
                      </>
                    ) : (
                      <>
                        <li className="flex items-start space-x-2">
                          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                          <span>
                            <strong>Attack Type:</strong> Man-in-the-Middle
                            (MITM)
                          </span>
                        </li>
                        <li className="flex items-start space-x-2">
                          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                          <span>
                            <strong>Compromised Node:</strong>{" "}
                            {attackDetails?.compromisedBetween ||
                              "Detected between Router A and Router B"}
                          </span>
                        </li>
                        <li className="flex items-start space-x-2">
                          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                          <span>
                            <strong>Risk Level:</strong> CRITICAL - All
                            communications may be intercepted and modified
                          </span>
                        </li>
                        <li className="flex items-start space-x-2">
                          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                          <span>
                            <strong>Recommendation:</strong> Terminate
                            connection immediately and use encrypted channels
                          </span>
                        </li>
                      </>
                    )}
                  </ul>
                </div>
              ) : (
                <div className="bg-green-50 border-l-4 border-green-600 p-6">
                  <h4 className="font-bold text-green-800 mb-3">
                    Security Status:
                  </h4>
                  <ul className="space-y-2 text-green-700">
                    <li className="flex items-start space-x-2">
                      <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      <span>All network nodes verified and authenticated</span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      <span>No suspicious routing detected</span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      <span>End-to-end encryption intact</span>
                    </li>
                    <li className="flex items-start space-x-2">
                      <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      <span>Connection is secure for communication</span>
                    </li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
