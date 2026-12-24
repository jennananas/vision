import { useEffect, useState } from "react";
import { todayKey } from "../features/arcs/services/arcDates";

export function useToday() {
  const [today, setToday] = useState(todayKey);
  useEffect(() => {
    let timer: number;
    function refresh() {
      window.clearTimeout(timer);
      setToday(todayKey());
      const now = new Date();
      const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = window.setTimeout(refresh, nextDay.getTime() - now.getTime() + 50);
    }
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return today;
}
