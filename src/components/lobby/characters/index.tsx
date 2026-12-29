"use client";

import type { ComponentType } from "react";
import { findColor, type Equipped } from "@/shared/cosmetics";
import Ember from "./Ember";
import Glim from "./Glim";
import Mugsy from "./Mugsy";
import Nashmi from "./Nashmi";
import Puff from "./Puff";
import Rollo from "./Rollo";
import Sprout from "./Sprout";
import type { MotionRef } from "./motion";
import type { CharacterProps } from "./parts";

const MODELS: Record<string, ComponentType<CharacterProps>> = {
  ember: Ember,
  mugsy: Mugsy,
  puff: Puff,
  sprout: Sprout,
  glim: Glim,
  rollo: Rollo,
  nashmi: Nashmi,
};

/** These clap with their own hands, so the podium gives them no gloves. */
export const HAS_HANDS: ReadonlySet<string> = new Set(["nashmi"]);

/** A dressed character. Used both in the lounge and in the shop preview. */
export default function CharacterModel({ equipped, motion }: { equipped: Equipped; motion: MotionRef }) {
  const Model = MODELS[equipped.character] ?? Ember;
  return <Model color={findColor(equipped.color)?.hex ?? "#ff8a2b"} hat={equipped.hat} face={equipped.face} motion={motion} />;
}
