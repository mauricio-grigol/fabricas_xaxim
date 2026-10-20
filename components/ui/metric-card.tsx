import React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: string;
    isPositive?: boolean;
    isNeutral?: boolean;
  };
  accentColor?: "cyan" | "violet" | "emerald" | "amber" | "rose";
  className?: string;
}

export function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  accentColor = "cyan",
  className,
}: MetricCardProps) {
  const colorMap = {
    cyan: "text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border-cyan-500/25",
    violet: "text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/25",
    emerald: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/25",
    amber: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/25",
    rose: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/25",
  };

  return (
    <div className={cn("glow-card p-5 relative overflow-hidden", className)}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs uppercase tracking-wider font-semibold text-slate-600 dark:text-slate-300">
          {title}
        </span>
        <div className={cn("p-2.5 rounded-xl border transition-colors", colorMap[accentColor])}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
      <div className="text-3xl font-bold font-heading text-slate-900 dark:text-white mb-1 tracking-tight">
        {value}
      </div>
      {(subtitle || trend) && (
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 pt-1">
          {trend && (
            <span
              className={cn(
                "font-semibold px-1.5 py-0.5 rounded border text-[11px]",
                trend.isNeutral
                  ? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700"
                  : trend.isPositive
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 dark:border-emerald-500/50"
                  : "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/30 dark:border-rose-500/50"
              )}
            >
              {trend.value}
            </span>
          )}
          {subtitle && <span>{subtitle}</span>}
        </div>
      )}
    </div>
  );
}
