import { cn } from "@/lib/utils";
import { ReactNode } from "react";

export function BadgeRotateBorder({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className="liquid-glass-pill relative inline-flex overflow-hidden rounded-full p-px">
      <span
        className={cn(
          "absolute inset-[-1000%] bg-[conic-gradient(from_90deg_at_50%_50%,#4e4e4e_0%,#d4d4d4_50%,#414141_100%)] opacity-60",
          "animate-[spin_3s_linear_infinite] dark:bg-[conic-gradient(from_90deg_at_50%_50%,#c2c2c2_0%,#505050_50%,#bebebe_100%)]",
        )}
      />
      <span
        className={cn(
          "relative inline-flex h-full w-full items-center justify-center rounded-full bg-white/75 px-3.5 py-1 text-xs font-medium text-neutral-700 backdrop-blur-2xl dark:bg-neutral-950/75 dark:text-neutral-100",
          className,
        )}
      >
        {children}
      </span>
    </div>
  );
}
