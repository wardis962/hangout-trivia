"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BoxGeometry, Color, Object3D, type Group, type InstancedMesh } from "three";
import { useT } from "@/lib/i18n";
import { ENTER, FALL, FLOOR, FULL, GAP, swingAt, type TowerView } from "@/shared/tower";
import { Glow } from "../characters/effects";
import Label from "../Label";

const SCALE = 0.21;
const SHOWN = 12;
/** The top of the table that `coffeeTray` draws. */
const TABLE_Y = 0.45;
const BLOCK = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
const helper = new Object3D();
const tint = new Color();
/** What stands there while nobody plays. */
const RESTING = [[0, 2.6], [0.1, 2.4], [-0.05, 2.1], [0.05, 1.9], [-0.1, 1.5]] as const;

interface TowerTableProps {
  view: TowerView | null;
  near: boolean;
  colorOf: (playerId: string) => string;
  onUse: () => void;
}

/** The tower as everybody else in the lounge sees it: small, on the table, and always up to date. */
export function TowerTable({ view, near, colorOf, onUse }: TowerTableProps) {
  const t = useT();
  const blocks = useRef<InstancedMesh>(null);
  const windows = useRef<InstancedMesh>(null);
  const group = useRef<Group>(null);
  const since = useRef(0);
  const live = view && view.stage !== "open" && view.stage !== "over" ? view : null;
  const key = `${view?.stage}${view?.turn}`;
  useEffect(() => {
    since.current = performance.now() - (view?.ms ?? 0);
    // Only a new stage starts the clock again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const pieces = useMemo(
    () => (live ? live.blocks.slice(-SHOWN).map((b) => ({ x: b.x, w: b.w, color: colorOf(b.by) })) : RESTING.map(([x, w], i) => ({ x, w, color: ["#e2475a", "#ffb347", "#3fb8c9", "#b79cf0", "#4fc48a"][i] }))),
    [live, colorOf],
  );
  useFrame(({ clock }) => {
    const mesh = blocks.current;
    const glass = windows.current;
    if (!mesh || !glass) return;
    const s = (performance.now() - since.current) / 1000;
    const count = pieces.length;
    for (let i = 0; i <= SHOWN; i++) {
      const piece = pieces[i];
      helper.rotation.set(0, 0, 0);
      let { x, w } = piece ?? { x: 0, w: 0 };
      let y = i * FLOOR;
      let color = piece?.color ?? "#fff";
      if (live?.stage === "landed" && i === count - 1) y += GAP * (1 - Math.min(1, s / FALL) ** 2);
      if (live?.stage === "fell" && s > 1.3) {
        const fall = Math.max(0, s - 1.3 - (count - i) * 0.04);
        x += fall * 3 * (i % 2 ? 1 : -1);
        y = Math.max(0, y - 9 * fall * fall);
        w *= Math.max(0, 1 - fall * 0.9);
      }
      if (i === count && live?.stage === "swing") {
        x = swingAt(live.blocks.length, live.turn, s - ENTER);
        y = count * FLOOR + GAP;
        w = live.blocks[live.blocks.length - 1]?.w ?? FULL;
        color = colorOf(live.riderId ?? "");
      }
      const shown = w > 0.01;
      helper.position.set(x, y, 0);
      helper.scale.set(shown ? w : 0.0001, shown ? FLOOR * 0.94 : 0.0001, shown ? 2 : 0.0001);
      helper.updateMatrix();
      mesh.setMatrixAt(i, helper.matrix);
      mesh.setColorAt(i, tint.set("#f2e2c4").lerp(new Color(color), 0.72));
      // One band of light per floor stands for its windows.
      helper.position.set(x, y + FLOOR * 0.34, 0);
      helper.scale.set(shown ? w * 0.8 : 0.0001, shown ? FLOOR * 0.3 : 0.0001, shown ? 2.04 : 0.0001);
      helper.updateMatrix();
      glass.setMatrixAt(i, helper.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    glass.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (group.current) group.current.rotation.y = 0.35 + Math.sin(clock.elapsedTime * 0.4) * 0.12;
  });
  return (
    <group
      onClick={(e) => {
        e.stopPropagation();
        onUse();
      }}
    >
      <group ref={group} position={[0, TABLE_Y, 0]} scale={SCALE}>
        <instancedMesh ref={blocks} args={[BLOCK, undefined, SHOWN + 1]} frustumCulled={false}>
          <meshStandardMaterial roughness={0.7} />
        </instancedMesh>
        <instancedMesh ref={windows} args={[BLOCK, undefined, SHOWN + 1]} frustumCulled={false}>
          <meshBasicMaterial color="#ffc568" toneMapped={false} />
        </instancedMesh>
      </group>
      <Glow flat color={near ? "#8a5a22" : "#4a2c14"} size={near ? 1.35 : 1.05} position={[0, TABLE_Y + 0.01, 0]} />
      <Label position={[0, TABLE_Y + (live ? Math.min(live.blocks.length + 2, SHOWN + 1.5) : 5.4) * FLOOR * SCALE + 0.35, 0]}>
        <span className="rounded-full bg-night/80 px-2.5 py-0.5 text-sm font-extrabold whitespace-nowrap text-ember">{live ? t("Floor {n}", { n: live.blocks.length }) : t("Tower")}</span>
      </Label>
    </group>
  );
}
