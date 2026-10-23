import React from "react";
import { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface MetricCardProps {
  title: string;
  value: string | number | React.ReactNode;
  subtitle?: string;
  icon: LucideIcon;
  trend?: {
    value: string;
    isPositive?: boolean;
    isNeutral?: boolean;
  };
  accentColor?: "cyan" | "violet" | "emerald" | "amber" | "rose";
  className?: string;
  children?: React.ReactNode;
}

export function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  accentColor = "cyan",
  className,
  children,
}: MetricCardProps) {
  const colorMap = {
    cyan: "text-cyan-700 bg-cyan-100 border-2 border-cyan-300 shadow-sm",
    violet: "text-violet-700 bg-violet-100 border-2 border-violet-300 shadow-sm",
    emerald: "text-emerald-700 bg-emerald-100 border-2 border-emerald-300 shadow-sm",
    amber: "text-amber-900 bg-amber-100 border-2 border-amber-300 shadow-sm",
    rose: "text-rose-700 bg-rose-100 border-2 border-rose-300 shadow-sm",
  };

  return (
    <div
      className={cn(
        "glow-card p-5 relative overflow-hidden bg-white border-2 border-slate-200 shadow-sm h-full flex flex-col justify-between",
        className
      )}
    >
      <div>
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs uppercase tracking-wider font-extrabold text-slate-700">
            {title}
          </span>
          <div className={cn("p-2.5 rounded-xl border transition-colors", colorMap[accentColor])}>
            <Icon className="w-5 h-5 stroke-[2.5]" />
          </div>
        </div>
        {typeof value === "string" || typeof value === "number" ? (
          <div className="text-3xl font-extrabold font-heading text-slate-950 mb-1 tracking-tight">
            {value}
          </div>
        ) : (
          <div className="mb-1">{value}</div>
        )}
        {(subtitle || trend) && (
          <div className="flex items-center gap-2 text-xs text-slate-600 font-medium pt-1">
            {trend && (
              <span
                className={cn(
                  "font-bold px-2 py-0.5 rounded-md border text-[11px]",
                  trend.isNeutral
                    ? "bg-slate-100 text-slate-800 border-slate-300"
                    : trend.isPositive
                    ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                    : "bg-rose-100 text-rose-800 border-rose-300"
                )}
              >
                {trend.value}
              </span>
            )}
            {subtitle && <span>{subtitle}</span>}
          </div>
        )}
      </div>
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}
