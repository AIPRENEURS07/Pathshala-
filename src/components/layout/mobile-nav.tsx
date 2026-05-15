"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  House,
  PencilLine,
  ClipboardCheck,
  BarChart3,
  Menu,
} from "lucide-react";
import { MOBILE_TABS_STUDENT } from "@/lib/constants";

const iconMap: Record<string, React.ComponentType<{ size?: number }>> = {
  House,
  PencilLine,
  ClipboardCheck,
  BarChart3,
  Menu,
};

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-surface border-t border-border z-40 pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-center justify-around h-16">
        {MOBILE_TABS_STUDENT.map((tab) => {
          const Icon = iconMap[tab.icon];
          const isActive = pathname === tab.href;

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`flex flex-col items-center justify-center gap-0.5 w-full h-full transition-colors
                ${
                  isActive
                    ? "text-accent font-medium"
                    : "text-text-secondary"
                }`}
            >
              {Icon && <Icon size={24} />}
              <span className="text-[10px]">{tab.label}</span>
              {isActive && (
                <span className="w-1 h-1 rounded-full bg-accent" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
