"use client";

import type { ComponentType } from "react";
import { findColor, type Equipped } from "@/shared/cosmetics";
import Falafel from "./Falafel";
import Finjan from "./Finjan";
import Glim from "./Glim";
import Jamal from "./Jamal";
import Nashmi from "./Nashmi";
import Puff from "./Puff";
import Rollo from "./Rollo";
import Sprout from "./Sprout";
import type { MotionRef } from "./motion";
import type { CharacterProps } from "./parts";

/** The ids are older than some of the models. They stay, because players own and wear them by id. */
const MODELS: Record<string, ComponentType<CharacterProps>> = {
  ember: Falafel,
  mugsy: Finjan,
  puff: Puff,
  sprout: Sprout,
  glim: Glim,
  rollo: Rollo,
  nashmi: Nashmi,
  jamal: Jamal,
};

/** These clap with their own hands, so the podium gives them no gloves. */
export const HAS_HANDS: ReadonlySet<string> = new Set(["nashmi"]);

/** A dressed character. Used both in the lounge and in the shop preview. */
export default function CharacterModel({ equipped, motion }: { equipped: Equipped; motion: MotionRef }) {
  const Model = MODELS[equipped.character] ?? Falafel;
  return <Model color={findColor(equipped.color)?.hex ?? "#ff8a2b"} hat={equipped.hat} face={equipped.face} motion={motion} />;
}
