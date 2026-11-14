import { useEffect, useState } from "react";
import { apiFetch } from "../api";

export default function LoyaltyPage() {
  const [balance, setBalance] = useState(null);
  const [ledger, setLedger] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([apiFetch("/api/loyalty/balance"), apiFetch("/api/loyalty/ledger")])
      .then(([bal, led]) => {
        setBalance(bal);
        setLedger(led);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container" style={{ paddingTop: 28 }}>
      <h1 className="display-xl">Loyalty Points</h1>
      <p style={{ color: "var(--body)", marginTop: 0 }}>
        Live balance from <code>VW_USER_POINTS_BALANCE</code> and history from <code>LOYALTY_LEDGER</code>.
      </p>

      {error && <div className="alert alert-error">{error}</div>}
      {loading && <p>Loading loyalty data...</p>}

      {balance && (
        <div className="form-grid" style={{ marginTop: 20 }}>
          <div className="soft-box">
            <div className="field-label">Current Points</div>
            <div style={{ fontSize: 28, fontWeight: 700 }}>{balance.CURRENT_POINTS}</div>
          </div>
          <div className="soft-box">
            <div className="field-label">Total Earned</div>
            <div style={{ fontSize: 28, fontWeight: 700 }}>+{balance.TOTAL_EARNED}</div>
          </div>
          <div className="soft-box">
            <div className="field-label">Total Reversed</div>
            <div style={{ fontSize: 28, fontWeight: 700 }}>-{balance.TOTAL_REVERSED}</div>
          </div>
        </div>
      )}

      <section className="section-block">
        <h2 className="section-label">[+] Points Ledger ({ledger.length})</h2>
        <div className="table-wrap">
          <table className="mono-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Booking</th>
                <th>Delta</th>
                <th>Reason</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {ledger.length === 0 ? (
                <tr><td colSpan="5">No ledger entries yet.</td></tr>
              ) : (
                ledger.map((row) => (
                  <tr key={row.LEDGER_ID}>
                    <td>#{row.LEDGER_ID}</td>
                    <td>{row.BOOKING_ID ? `#${row.BOOKING_ID}` : "-"}</td>
                    <td>
                      <strong style={{ color: row.POINTS_DELTA >= 0 ? "#166534" : "var(--danger-hover)" }}>
                        {row.POINTS_DELTA >= 0 ? `+${row.POINTS_DELTA}` : row.POINTS_DELTA}
                      </strong>
                    </td>
                    <td>{row.REASON}</td>
                    <td>{row.CREATED_AT}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
