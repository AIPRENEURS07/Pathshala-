import { createClient } from "@supabase/supabase-js";
import { sendEmail } from "@/lib/email";

// Use service-level client for cron (no user context)
function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

export async function GET(request: Request) {
  // Verify cron secret to prevent unauthorized access
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getAdminClient();
  const today = new Date().toISOString().split("T")[0];

  // Find users who have daily_reminder enabled and haven't logged today
  const { data: prefs } = await supabase
    .from("notification_prefs")
    .select("user_id")
    .eq("daily_reminder", true);

  if (!prefs || prefs.length === 0) {
    return Response.json({ sent: 0, message: "No users with reminders enabled" });
  }

  const userIds = prefs.map((p) => p.user_id);

  // Get today's logs to find who already logged
  const { data: todayLogs } = await supabase
    .from("daily_logs")
    .select("user_id")
    .eq("log_date", today)
    .in("user_id", userIds);

  const loggedUserIds = new Set((todayLogs || []).map((l) => l.user_id));
  const needReminder = userIds.filter((id) => !loggedUserIds.has(id));

  if (needReminder.length === 0) {
    return Response.json({ sent: 0, message: "All users have logged today" });
  }

  // Get emails and names for users who need reminders
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name")
    .in("id", needReminder);

  // We need auth.users for emails - use profiles + auth metadata
  // Since we can't access auth.users with anon key, we'll get emails from
  // a join approach. For now, we'll query users who have profiles.
  let sent = 0;

  for (const profile of profiles || []) {
    // Get user email from auth
    const { data: userData } = await supabase.auth.admin.getUserById(profile.id);
    const email = userData?.user?.email;

    if (!email) continue;

    const firstName = profile.full_name?.split(" ")[0] || "Student";

    try {
      await sendEmail({
        to: email,
        subject: `${firstName}, don't forget to log today`,
        html: `
          <div style="font-family: system-ui, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px 16px;">
            <h2 style="color: #0F172A; font-size: 20px; margin-bottom: 8px;">Hey ${firstName} 👋</h2>
            <p style="color: #64748B; font-size: 14px; line-height: 1.6;">
              You haven't logged your study hours today. It takes less than a minute — just open Pathshala and tap "Log Today".
            </p>
            <p style="color: #64748B; font-size: 14px; line-height: 1.6;">
              Consistency beats intensity. Don't break the chain.
            </p>
            <a href="${process.env.NEXT_PUBLIC_APP_URL || "https://pathshala.app"}/log"
              style="display: inline-block; background: #0369A1; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: 600; margin-top: 16px;">
              Log Today →
            </a>
            <p style="color: #94A3B8; font-size: 11px; margin-top: 24px;">
              You're receiving this because you have daily reminders enabled in Pathshala.
              You can turn this off in Settings → Notifications.
            </p>
          </div>
        `,
      });
      sent++;
    } catch {
      // Skip failed emails silently
    }
  }

  return Response.json({ sent, total: needReminder.length });
}
