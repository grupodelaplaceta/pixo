"use client";

import { useParams } from "next/navigation";
import { GameCanvas } from "@/components/three/GameCanvas";

export default function PlayPage() {
  const params = useParams<{ slug: string }>();
  return <GameCanvas world={params.slug} />;
}
