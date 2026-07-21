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
    // Brand palette (Primary Blue, Cyan, Periwinkle, Teal
    // Green, Orange, Light Blue, Dark Gray, Red). Primary Blue leads so the main
    // series reads as the brand colour.
    series: isDark
      ? ["#3aa0e0", "#0CB5D3", "#7f8ecb", "#4BA696", "#F4901A", "#ABD6E3", "#DF2425", "#9aa0a0"]
      : ["#115DA6", "#0CB5D3", "#51629F", "#4BA696", "#F4901A", "#ABD6E3", "#494A4A", "#DF2425"],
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
