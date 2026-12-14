import { useEffect, useState } from "react";
import { getHealth } from "../lib/api.js";

export default function HomePage() {
  const [state, setState] = useState({
    loading: true,
    data: null,
    error: null,
  });

  useEffect(() => {
    let active = true;

    getHealth()
      .then((data) => {
        if (active) {
          setState({ loading: false, data, error: null });
        }
      })
      .catch((err) => {
        if (active) {
          setState({ loading: false, data: null, error: err.message });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Campus Flow</h1>
        <p className="mt-1 text-sm text-slate-600">
          System foundation status check
        </p>

        <div className="mt-6 rounded-md border border-slate-200 bg-slate-50 p-4 text-sm">
          {state.loading && (
            <p className="text-slate-600">Checking backend health...</p>
          )}

          {state.error && (
            <div className="text-red-700">
              <p className="font-semibold">API unreachable</p>
              <p className="mt-1">{state.error}</p>
            </div>
          )}

          {state.data && (
            <dl className="space-y-2">
              <div className="flex justify-between">
                <dt className="text-slate-600">API Status</dt>
                <dd className="font-medium text-emerald-700">
                  {state.data.status}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Database</dt>
                <dd
                  className={`font-medium ${
                    state.data.db ? "text-emerald-700" : "text-amber-700"
                  }`}
                >
                  {state.data.db ? "Connected" : "Unreachable"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-600">Server Time</dt>
                <dd className="font-mono text-xs text-slate-700">
                  {state.data.time}
                </dd>
              </div>
            </dl>
          )}
        </div>
      </div>
    </main>
  );
}
