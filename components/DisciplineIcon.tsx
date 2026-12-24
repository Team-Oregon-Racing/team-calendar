import {
  BackpackIcon,
  BarrierIcon,
  BoltIcon,
  GravelIcon,
  MountainIcon,
  RoadIcon,
  TrackIcon,
} from "@/components/ui";

const icons: Record<string, typeof RoadIcon> = {
  Road: RoadIcon,
  Gravel: GravelIcon,
  Mountain: MountainIcon,
  "Cyclocross (CX)": BarrierIcon,
  Track: TrackIcon,
  "E-bike": BoltIcon,
  Bikepacking: BackpackIcon,
};

/** Our own small drawing for a main discipline. One added later has none until it's drawn. */
export function DisciplineIcon({ name }: { name: string }) {
  const Icon = icons[name];
  return Icon ? <Icon className="size-4 shrink-0" /> : null;
}
