import { createClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email";

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getAdminClient();
  const today = new Date();
  const threeDaysAgo = new Date(today.getTime() - 3 * 86400000).toISOString().split("T")[0];
  const weekAgo = new Date(today.getTime() - 7 * 86400000).toISOString().split("T")[0];
  const todayStr = today.toISOString().split("T")[0];

  // Find users with drift alerts enabled
  const { data: prefs } = await supabase
    .from("notification_prefs")
    .select("user_id")
    .eq("drift_alerts", true);

  if (!prefs || prefs.length === 0) {
    return Response.json({ sent: 0 });
  }

  const userIds = prefs.map((p) => p.user_id);
  let sent = 0;

  for (const userId of userIds) {
    // Get recent logs for drift detection
    const { data: recentLogs } = await supabase
      .from("daily_logs")
      .select("log_date, log_entries(hours)")
      .eq("user_id", userId)
      .gte("log_date", weekAgo)
      .lte("log_date", todayStr);

    const alerts: string[] = [];

    // Check: no logs in last 3 days
    const recentDates = new Set((recentLogs || []).map((l) => l.log_date));
    let missedDays = 0;
    for (let i = 0; i < 3; i++) {
      const d = new Date(today.getTime() - i * 86400000).toISOString().split("T")[0];
      if (!recentDates.has(d)) missedDays++;
    }
    if (missedDays >= 2) {
      alerts.push(`You haven't logged ${missedDays} of the last 3 days.`);
    }

    // Check: study hours dropping
    const { data: goal } = await supabase
      .from("goals")
      .select("daily_hours_target")
      .eq("user_id", userId)
      .limit(1)
      .single();

    const dailyTarget = goal?.daily_hours_target || 8;
    const weekHours = (recentLogs || []).reduce((total, log) => {
      const entries = (log.log_entries || []) as Array<{ hours: number }>;
      return total + entries.reduce((s, e) => s + (e.hours || 0), 0);
    }, 0);

    const daysInRange = recentLogs?.length || 0;
    if (daysInRange > 0) {
      const avgDaily = weekHours / 7;
      if (avgDaily < dailyTarget * 0.6) {
        alerts.push(`Your daily average is ${avgDaily.toFixed(1)}h, below your ${dailyTarget}h target.`);
      }
    }

    if (alerts.length === 0) continue;

    // Get user profile and email
    const [profileRes, userRes] = await Promise.all([
      supabase.from("profiles").select("full_name").eq("id", userId).single(),
      supabase.auth.admin.getUserById(userId),
    ]);

    const email = userRes.data?.user?.email;
    if (!email) continue;

    const firstName = profileRes.data?.full_name?.split(" ")[0] || "Student";

    try {
      await sendEmail({
        to: email,
        subject: `Drift alert: ${firstName}, you're falling behind`,
        html: `
          <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 16px;">
            <h2 style="color: #0F172A; font-size: 20px; margin-bottom: 8px;">Heads up, ${firstName}</h2>
            <p style="color: #64748B; font-size: 14px; line-height: 1.6;">
              We noticed some things that need your attention:
            </p>
            <ul style="color: #0F172A; font-size: 14px; line-height: 1.8; padding-left: 20px;">
              ${alerts.map((a) => `<li>${a}</li>`).join("")}
            </ul>
            <p style="color: #64748B; font-size: 14px; line-height: 1.6;">
              It's okay to have off days — but catching the drift early is what matters.
              Open Pathshala and get back on track.
            </p>
            <a href="${process.env.NEXT_PUBLIC_APP_URL || "https://pathshala.app"}/dashboard"
              style="display: inline-block; background: #0369A1; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 600; margin-top: 16px;">
              Open Dashboard →
            </a>
            <p style="color: #94A3B8; font-size: 11px; margin-top: 24px;">
              You can disable drift alerts in Settings → Notifications.
            </p>
          </div>
        `,
      });
      sent++;
    } catch {
      // Skip failed emails
    }

    // Also notify guardian if they have guardian reports enabled
    const { data: guardianLink } = await supabase
      .from("guardian_links")
      .select("guardian_email")
      .eq("student_id", userId)
      .eq("status", "active")
      .limit(1)
      .single();

    if (guardianLink) {
      // Check if guardian reports are enabled for this student
      const guardianReportsEnabled = prefs.find((p) => p.user_id === userId);
      if (guardianReportsEnabled) {
        try {
          await sendEmail({
            to: guardianLink.guardian_email,
            subject: `Update on ${firstName}'s study progress`,
            html: `
              <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 16px;">
                <h2 style="color: #0F172A; font-size: 20px; margin-bottom: 8px;">Progress update for ${firstName}</h2>
                <p style="color: #64748B; font-size: 14px; line-height: 1.6;">
                  Here's what we noticed this week:
                </p>
                <ul style="color: #0F172A; font-size: 14px; line-height: 1.8; padding-left: 20px;">
                  ${alerts.map((a) => `<li>${a}</li>`).join("")}
                </ul>
                <p style="color: #64748B; font-size: 14px; line-height: 1.6;">
                  <strong>Tip:</strong> A supportive conversation works better than pressure. Ask what's going on, not why they're behind.
                </p>
                <a href="${process.env.NEXT_PUBLIC_APP_URL || "https://pathshala.app"}/guardian"
                  style="display: inline-block; background: #0369A1; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 600; margin-top: 16px;">
                  View Dashboard →
                </a>
                <p style="color: #94A3B8; font-size: 11px; margin-top: 24px;">
                  ${firstName} has opted to share progress updates with you via Pathshala.
                </p>
              </div>
            `,
          });
          sent++;
        } catch {
          // Skip
        }
      }
    }
  }

  return Response.json({ sent });
}
