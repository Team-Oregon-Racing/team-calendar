import {
  BikepackingIcon,
  CyclocrossIcon,
  EbikeIcon,
  GravelIcon,
  MountainIcon,
  RoadIcon,
  TrackIcon,
} from "@/components/ui";

const icons: Record<string, typeof RoadIcon> = {
  Road: RoadIcon,
  Gravel: GravelIcon,
  Mountain: MountainIcon,
  "Cyclocross (CX)": CyclocrossIcon,
  Track: TrackIcon,
  "E-bike": EbikeIcon,
  Bikepacking: BikepackingIcon,
};

/** Our own small drawing for a main discipline. One added later has none until it's drawn. */
export function DisciplineIcon({ name }: { name: string }) {
  const Icon = icons[name];
  return Icon ? <Icon className="h-5 w-auto shrink-0" /> : null;
}
