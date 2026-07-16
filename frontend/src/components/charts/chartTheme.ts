import { useEffect, useState } from "react";

/**
 * Recharts takes concrete color strings, not CSS variables, so we resolve the
 * theme tokens from the document root and re-resolve whenever the `dark` class
 * toggles. This keeps every chart automatically consistent with the light/dark
 * theme without hardcoding hex values per chart.
 */
export interface ChartTheme {
  grid: string;
  axis: string;
  tooltipBg: string;
  tooltipBorder: string;
  series: string[];
}

function resolve(): ChartTheme {
  const styles = getComputedStyle(document.documentElement);
  const v = (name: string) => `hsl(${styles.getPropertyValue(name).trim()})`;
  const isDark = document.documentElement.classList.contains("dark");
  return {
    grid: v("--border"),
    axis: v("--muted-foreground"),
    tooltipBg: v("--card"),
    tooltipBorder: v("--border"),
    // A brand-forward categorical palette (teal-green primary + supporting hues)
    series: isDark
      ? ["#2dd4a7", "#60a5fa", "#c084fc", "#fbbf24", "#f87171", "#38bdf8", "#a3e635"]
      : ["#0f766e", "#2563eb", "#7c3aed", "#d97706", "#dc2626", "#0891b2", "#65a30d"],
  };
}

export function useChartTheme(): ChartTheme {
  const [theme, setTheme] = useState<ChartTheme>(() => resolve());

  useEffect(() => {
    const observer = new MutationObserver(() => setTheme(resolve()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return theme;
}
