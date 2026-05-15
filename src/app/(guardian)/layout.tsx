"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, FileText, ClipboardCheck, Settings, LogOut } from "lucide-react";
import { BRAND_NAME, NAV_ITEMS_GUARDIAN } from "@/lib/constants";
import { useAuth } from "@/hooks/use-auth";

const iconMap: Record<string, React.ComponentType<{ size?: number }>> = {
  LayoutDashboard: House,
  FileText,
  ClipboardCheck,
  Settings,
};

export default function GuardianLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, profile, loading, signOut } = useAuth();

  const displayName = profile?.full_name || user?.user_metadata?.full_name || "Guardian";
  const initial = displayName.charAt(0).toUpperCase();

  return (
    <div className="min-h-screen">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-60 flex-col bg-sidebar text-white h-screen fixed left-0 top-0 z-30">
        <div className="px-6 py-6 border-b border-white/10">
          <h1 className="text-xl font-bold tracking-tight">{BRAND_NAME}</h1>
          <span className="text-[10px] text-white/50">Guardian View</span>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS_GUARDIAN.map((item) => {
            const Icon = iconMap[item.icon];
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm transition-colors duration-150 ${
                  isActive
                    ? "bg-accent text-white font-medium"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                }`}
              >
                {Icon && <Icon size={20} />}
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="px-4 py-4 border-t border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-highlight/30 flex items-center justify-center text-sm font-medium">
              {loading ? "…" : initial}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{loading ? "Loading…" : displayName}</p>
              <span className="text-[10px] bg-highlight/20 text-highlight px-2 py-0.5 rounded-full">
                Parent
              </span>
            </div>
            {user && (
              <button
                onClick={signOut}
                className="p-1.5 rounded-lg hover:bg-white/10 transition-colors text-white/50 hover:text-white"
                title="Sign out"
              >
                <LogOut size={14} />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="md:ml-60 min-h-screen bg-background pb-20 md:pb-0">
        <div className="mx-auto max-w-5xl px-4 py-8 md:px-8">{children}</div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border z-30 flex">
        {NAV_ITEMS_GUARDIAN.map((item) => {
          const Icon = iconMap[item.icon];
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex-1 flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium ${
                isActive ? "text-accent" : "text-text-secondary"
              }`}
            >
              {Icon && <Icon size={20} />}
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
