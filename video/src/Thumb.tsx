import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { BODY, C, DISPLAY } from "./theme";
import { Logo, Outlined, panel } from "./ui";

/** 1280x720 thumbnail. */
export const Thumb: React.FC = () => (
  <AbsoluteFill style={{ background: C.ink, overflow: "hidden" }}>
    <Img src={staticFile("stills/arena.jpg")} style={{ position: "absolute", width: 1920 * 1.05, height: 1080 * 1.05, left: -330, top: -300 }} />
    <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(42,26,16,0.55), rgba(42,26,16,0) 55%)" }} />
    <div style={{ position: "absolute", left: 40, top: 40, transform: "rotate(-3deg)" }}>
      <Logo size={112} />
    </div>
    <div style={{ position: "absolute", right: 40, top: 46, textAlign: "right", transform: "rotate(2deg)" }}>
      <Outlined sw={18}>
        <span style={{ fontFamily: DISPLAY, fontSize: 86, lineHeight: 0.98, color: C.gold }}>
          LIVE PRICES
          <br />
          PULL THE ROPE
        </span>
      </Outlined>
    </div>
    <div style={{ position: "absolute", left: 40, bottom: 34, ...panel, padding: "8px 22px 10px", fontFamily: BODY, fontWeight: 900, fontSize: 28, color: C.ink }}>
      CoinGecko prices · Solana escrow
    </div>
  </AbsoluteFill>
);
