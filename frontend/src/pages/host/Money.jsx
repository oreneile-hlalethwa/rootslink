import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Printer, PiggyBank, Lightbulb, Receipt, TrendingUp, Landmark, Target, MonitorPlay } from "lucide-react";
import PageHeader from "../../components/PageHeader.jsx";
import BottomNav from "../../components/BottomNav.jsx";
import { api } from "../../lib/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { money, dateTime } from "../../utils/format.js";

const TIPS = [
  { title: "Pay yourself first", text: "Move a fixed share of every payment into savings before you spend. Even 10% adds up over a season." },
  { title: "Keep business and personal money apart", text: "Withdraw a set 'salary' each month instead of spending straight from your wallet. It shows what the business really earns." },
  { title: "Know your real price", text: "Add up ingredients, materials, transport and your time per guest. Your price should cover all of it plus profit." },
  { title: "Plan for quiet months", text: "Tourism is seasonal. Save more in December and Easter so you can cover costs in slower months." },
  { title: "Statements open doors", text: "Banks, SEDA and funders ask for proof of income. Download your monthly statement and keep a copy." },
];

const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const monthName = (key) => new Date(`${key}-01T00:00:00`).toLocaleDateString("en-ZA", { month: "long", year: "numeric" });

function readGoal() {
  try {
    return JSON.parse(localStorage.getItem("rootslink-savings-goal")) || null;
  } catch {
    return null;
  }
}

export default function HostMoney() {
  const { fullName } = useAuth();
  const navigate = useNavigate();
  const [month, setMonth] = useState(monthKey(new Date()));
  const [statement, setStatement] = useState(null);
  const [error, setError] = useState("");
  const [goal, setGoal] = useState(readGoal);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalName, setGoalName] = useState(goal?.name || "");
  const [goalAmount, setGoalAmount] = useState(goal ? String(goal.amount) : "");
  const [tip, setTip] = useState(() => new Date().getDate() % TIPS.length);
  const [lessonEarnings, setLessonEarnings] = useState(null);

  useEffect(() => {
    api("/host/lesson-earnings")
      .then(setLessonEarnings)
      .catch(() => {});
  }, []);

  useEffect(() => {
    setStatement(null);
    setError("");
    api(`/wallet/statement?month=${month}`)
      .then(setStatement)
      .catch((err) => setError(err.message));
  }, [month]);

  function shiftMonth(by) {
    const d = new Date(`${month}-01T00:00:00`);
    d.setMonth(d.getMonth() + by);
    setMonth(monthKey(d));
  }

  function saveGoal(e) {
    e.preventDefault();
    const next = { name: goalName.trim() || "My savings goal", amount: Math.max(1, Number(goalAmount) || 0) };
    setGoal(next);
    try {
      localStorage.setItem("rootslink-savings-goal", JSON.stringify(next));
    } catch {
      // Storage is off in this browser; the goal still works until the page closes
    }
    setEditingGoal(false);
  }

  // What the host earned and kept, worked out from the statement
  const insight = useMemo(() => {
    if (!statement) return null;
    const gross = statement.money_in_cents + statement.fees_cents;
    const payments = statement.transactions.filter((t) => t.kind === "received");
    return {
      gross,
      payments: payments.length,
      average: payments.length ? Math.round(statement.money_in_cents / payments.length) : 0,
      feeShare: gross ? Math.round((statement.fees_cents / gross) * 100) : 0,
      saveTen: Math.round(statement.money_in_cents * 0.1),
    };
  }, [statement]);

  const isThisMonth = month === monthKey(new Date());
  const saved = statement ? Math.max(0, statement.withdrawals_cents) / 100 : 0;
  const goalPct = goal ? Math.min(100, Math.round((saved / goal.amount) * 100)) : 0;

  return (
    <div className="screen">
      <PageHeader title="Money hub" onBack={() => navigate("/host/wallet")} />

      <main className="screen-body host-body">
        {/* ---------- Statement ---------- */}
        <section className="card statement" aria-label="Monthly statement">
          <div className="print-only statement-letterhead">
            <b>RootsLink</b> · Monthly statement
            <br />
            {fullName}
          </div>

          <div className="month-switch no-print">
            <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => shiftMonth(-1)}>
              <ChevronLeft size={20} />
            </button>
            <span>{monthName(month)}</span>
            <button type="button" className="icon-btn" aria-label="Next month" onClick={() => shiftMonth(1)} disabled={isThisMonth}>
              <ChevronRight size={20} />
            </button>
          </div>
          <div className="print-only" style={{ fontWeight: 700, marginBottom: 8 }}>
            {monthName(month)}
          </div>

          {error && <div className="form-message error">{error}</div>}
          {!statement && !error && <div className="empty-state">Loading statement...</div>}

          {statement && (
            <>
              <div className="statement-net">
                <div className="earn-label">You kept this month</div>
                <div className="earn-amount" style={{ color: statement.net_cents < 0 ? "var(--terracotta)" : "var(--green)" }}>
                  {money(statement.net_cents, { sign: true })}
                </div>
              </div>

              <div className="statement-grid">
                <div>
                  <span>Visitors paid you</span>
                  <b>{money(insight.gross)}</b>
                </div>
                <div>
                  <span>RootsLink fees (5%)</span>
                  <b>-{money(statement.fees_cents)}</b>
                </div>
                <div>
                  <span>Money in</span>
                  <b className="in">{money(statement.money_in_cents)}</b>
                </div>
                <div>
                  <span>Withdrawn to bank</span>
                  <b>{money(statement.withdrawals_cents)}</b>
                </div>
              </div>

              {statement.transactions.length > 0 ? (
                <table className="statement-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Description</th>
                      <th style={{ textAlign: "right" }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statement.transactions.map((t) => (
                      <tr key={t.id}>
                        <td>{dateTime(t.created_at)}</td>
                        <td>
                          {t.title}
                          <div className="statement-ref">
                            {t.detail} · Ref {t.reference}
                          </div>
                        </td>
                        <td style={{ textAlign: "right" }} className={t.amount_cents > 0 ? "in" : ""}>
                          {money(t.amount_cents, { sign: true })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="empty-state">No activity in {monthName(month)}.</div>
              )}

              <button type="button" className="btn-light no-print" onClick={() => window.print()}>
                <Printer size={18} />
                Download statement (PDF)
              </button>
            </>
          )}
        </section>

        {/* ---------- Learn online earnings ---------- */}
        {lessonEarnings && lessonEarnings.lessons > 0 && (
          <section className="card no-print" aria-label="Learn online earnings" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="section-head">
              <h2>Learn online this month</h2>
            </div>
            <div className="statement-grid">
              <div>
                <span>Watched</span>
                <b>{lessonEarnings.watch_minutes} min</b>
              </div>
              <div>
                <span>Learners</span>
                <b>{lessonEarnings.viewers}</b>
              </div>
              <div>
                <span>Your share</span>
                <b>{lessonEarnings.share_percent}%</b>
              </div>
              <div>
                <span>Estimated earnings</span>
                <b className="in">{money(lessonEarnings.estimated_cents)}</b>
              </div>
            </div>
            <div className="insight-row">
              <MonitorPlay size={18} />
              <span>40% of all Premium money this month is shared between hosts by watch time on Premium lessons. Paid into your wallet at month end.</span>
            </div>
          </section>
        )}

        {/* ---------- Insights ---------- */}
        {insight && insight.payments > 0 && (
          <section className="card no-print" aria-label="What your numbers say" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="section-head">
              <h2>What your numbers say</h2>
            </div>
            <div className="insight-row">
              <Receipt size={18} />
              <span>
                <b>{insight.payments}</b> {insight.payments === 1 ? "payment" : "payments"}, about <b>{money(insight.average)}</b> each after fees.
              </span>
            </div>
            <div className="insight-row">
              <TrendingUp size={18} />
              <span>
                Fees were <b>{insight.feeShare}%</b> of what visitors paid. You kept the rest.
              </span>
            </div>
            <div className="insight-row">
              <Landmark size={18} />
              <span>
                Saving 10% of this month's income would put <b>{money(insight.saveTen)}</b> aside.
              </span>
            </div>
          </section>
        )}

        {/* ---------- Savings goal ---------- */}
        <section className="card no-print" aria-label="Savings goal" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="section-head">
            <h2>Savings goal</h2>
            {goal && !editingGoal && (
              <button type="button" className="link" style={{ border: 0, background: "none", fontSize: 13 }} onClick={() => setEditingGoal(true)}>
                Edit
              </button>
            )}
          </div>

          {goal && !editingGoal ? (
            <>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span className="banner-icon" style={{ background: "#F4F1EC", color: "var(--green)" }}>
                  <Target size={20} />
                </span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>{goal.name}</div>
                  <div className="booking-detail">
                    {money(saved * 100)} of {money(goal.amount * 100)} moved to your bank this month
                  </div>
                </div>
                <b>{goalPct}%</b>
              </div>
              <div className="progress-line" aria-label={`${goalPct}% of goal`}>
                <div style={{ width: `${goalPct}%` }} />
              </div>
            </>
          ) : (
            <form className="form" onSubmit={saveGoal}>
              <div className="field-hint" style={{ marginTop: 0 }}>
                Name something you're saving for, like a new gas stove or more chairs for guests.
              </div>
              <div className="field">
                <label htmlFor="g-name">What are you saving for?</label>
                <input id="g-name" maxLength={40} value={goalName} onChange={(e) => setGoalName(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="g-amount">Goal amount (R)</label>
                <input id="g-amount" type="number" inputMode="numeric" min={1} value={goalAmount} onChange={(e) => setGoalAmount(e.target.value)} required />
              </div>
              <button type="submit" className="btn-dark">
                <PiggyBank size={18} />
                Save goal
              </button>
            </form>
          )}
        </section>

        {/* ---------- Money tip ---------- */}
        <section className="tip no-print" aria-label="Money tip">
          <div className="tip-icon">
            <Lightbulb size={18} />
          </div>
          <div style={{ flex: 1 }}>
            <b>{TIPS[tip].title}</b>
            <div style={{ marginTop: 4 }}>{TIPS[tip].text}</div>
            <button type="button" className="link" style={{ border: 0, background: "none", padding: 0, marginTop: 8, fontSize: 13 }} onClick={() => setTip((t) => (t + 1) % TIPS.length)}>
              Next tip
            </button>
          </div>
        </section>
      </main>

      <BottomNav role="host" />
    </div>
  );
}