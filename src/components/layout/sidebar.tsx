"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  PencilLine,
  ClipboardCheck,
  BarChart3,
  MessageCircleQuestion,
  Users,
  Settings,
  Flame,
  LogOut,
} from "lucide-react";
import { BRAND_NAME, NAV_ITEMS_STUDENT } from "@/lib/constants";
import { useAuth } from "@/hooks/use-auth";

const iconMap: Record<string, React.ComponentType<{ size?: number }>> = {
  House,
  PencilLine,
  ClipboardCheck,
  BarChart3,
  MessageCircleQuestion,
  Users,
  Settings,
};

export function Sidebar() {
  const pathname = usePathname();
  const { user, profile, loading, signOut } = useAuth();

  const displayName = profile?.full_name || user?.user_metadata?.full_name || "Student";
  const initial = displayName.charAt(0).toUpperCase();
  const role = profile?.role || user?.user_metadata?.role || "student";

  return (
    <aside className="hidden md:flex md:w-60 flex-col bg-sidebar text-white h-screen fixed left-0 top-0 z-30">
      {/* Logo */}
      <div className="px-6 py-6 border-b border-white/10">
        <h1 className="text-xl font-bold tracking-tight">{BRAND_NAME}</h1>
      </div>

      {/* Nav items */}
      <nav className="flex-1 px-3 py-4 space-y-1">
        {NAV_ITEMS_STUDENT.map((item) => {
          const Icon = iconMap[item.icon];
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm transition-colors duration-150
                ${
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

      {/* User section */}
      <div className="px-4 py-4 border-t border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-sm font-medium">
            {loading ? "…" : initial}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">
              {loading ? "Loading…" : displayName}
            </p>
            <div className="flex items-center gap-1">
              <span className="text-[10px] bg-accent px-2 py-0.5 rounded-full capitalize">
                {role}
              </span>
              <Flame size={12} className="text-warning" />
            </div>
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
  );
}
