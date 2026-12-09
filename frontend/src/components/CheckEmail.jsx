import { Link } from "react-router-dom";
import { MailCheck } from "lucide-react";

// Shown after sign up when Supabase needs the user to confirm their email
export default function CheckEmail({ email, role }) {
  return (
    <div className="auth">
      <div className="check-email">
        <div className="check-email-icon">
          <MailCheck size={34} />
        </div>
        <h1 style={{ fontSize: 26 }}>Check your email</h1>
        <p className="subtitle">
          We sent a confirmation link to <b>{email}</b>. Open it to activate your account, then log in.
        </p>
      </div>
      <Link to={`/login?role=${role}`} className="btn-primary">
        Go to log in
      </Link>
    </div>
  );
}