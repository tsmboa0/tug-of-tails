import React from "react";
import { Composition, Still } from "remotion";
import { Demo, TOTAL } from "./Demo";
import { Thumb } from "./Thumb";
import { FPS } from "./timeline";

export const Root: React.FC = () => (
  <>
    <Composition id="Demo" component={Demo} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
    <Still id="Thumb" component={Thumb} width={1280} height={720} />
  </>
);
