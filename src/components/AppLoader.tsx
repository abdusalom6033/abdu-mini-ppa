"use client";

import dynamic from "next/dynamic";
import { Splash } from "./Splash";

// Ilova faqat brauzerda ishga tushadi (telefon xotirasi va Telegram'ga tayanadi).
// Yuklanguncha chiroyli boshlang'ich ekran ko'rinadi.
const App = dynamic(() => import("./App"), { ssr: false, loading: () => <Splash /> });

export function AppLoader() {
  return <App />;
}
