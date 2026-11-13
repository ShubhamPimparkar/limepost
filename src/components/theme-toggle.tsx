"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

/** Icons swap with CSS (dark: variant), so there is no hydration flicker. */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label="Switch between light and dark theme"
      className="border-border hover:bg-surface-2 grid size-11 place-items-center rounded-full border transition-colors"
    >
      <Sun aria-hidden className="hidden size-[18px] dark:block" />
      <Moon aria-hidden className="size-[18px] dark:hidden" />
    </button>
  );
}
