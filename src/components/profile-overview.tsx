import Link from "next/link";
import { Icon } from "./ui";
import { profileHref } from "@/lib/profile-navigation";

export function ProfileOverview({ bio, interests, stats, loading = false, demo = false, onPastActivity }: {
  bio: string;
  interests: string[];
  stats: { points: number; events: number; hours: number } | null;
  loading?: boolean;
  demo?: boolean;
  onPastActivity?: () => void;
}) {
  const metrics = stats && [
    { label: "Points", value: stats.points, icon: "trophy" },
    { label: "Events attended", value: stats.events, icon: "calendar" },
    { label: "Volunteer hours", value: stats.hours, icon: "clock" },
  ];
  return (
    <div className="profile-overview">
      <section className="card profile-personal">
        <h2>About me</h2>
        <p className="profile-bio">{bio || "Add a short bio to share your interests."}</p>
        <hr />
        <h2>Interests</h2>
        {interests.length ? <div className="pills">
          {interests.map((interest) => <span className="chip" key={interest}>{interest}</span>)}
        </div> : <p className="small muted">No interests added yet.</p>}
      </section>
      <section className="card profile-impact">
        <h2>{demo ? "My simulated community impact" : "My community impact"}</h2>
        <p className="muted small">{demo ? "Verified all-time demo activity" : "Verified all-time activity"}</p>
        {loading ? <p role="status" className="profile-impact-status">Loading participation…</p> : metrics ? (
          <dl className="profile-impact-metrics">
            {metrics.map(({ label, value, icon }) => (
              <div className="profile-impact-metric" key={label}>
                <dt><span className="profile-metric-icon"><Icon name={icon} /></span>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        ) : <p className="profile-impact-status small muted">Participation statistics are unavailable.</p>}
        {demo && <p className="small muted">Simulated totals stay in Demo Mode.</p>}
        <Link className="profile-impact-link" href={`${demo ? "/demo" : ""}${profileHref("Past Activity")}`} scroll={false} onClick={onPastActivity}>
          View past activity <Icon name="arrow" />
        </Link>
      </section>
    </div>
  );
}
