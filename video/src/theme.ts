import { loadFont as loadLilita } from "@remotion/google-fonts/LilitaOne";
import { loadFont as loadNunito } from "@remotion/google-fonts/Nunito";

// the game's own palette (apps/web/src/styles/app.css)
export const C = {
  ink: "#2a1a10",
  ink2: "#4e2f17",
  inkSoft: "#6b5443",
  cream: "#fff4de",
  cream2: "#fbe7c2",
  cream3: "#f4d9a8",
  mud: "#6b4426",
  gecko: "#7ed957",
  geckoDeep: "#3fa34d",
  jade: "#19c3b1",
  jadeDeep: "#0b7f73",
  ember: "#ff6a4d",
  emberDeep: "#c2412b",
  gold: "#ffc93c",
  goldDeep: "#d69a12",
  sunset: "#ff9f43",
  sky: "#7a86f5",
  dusk: "#4b3f9e",
  up: "#17935a",
  down: "#d63c41",
};

export const DISPLAY = loadLilita().fontFamily;
export const BODY = loadNunito("normal", { weights: ["700", "800", "900"], subsets: ["latin"] }).fontFamily;
