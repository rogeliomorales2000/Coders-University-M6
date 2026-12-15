import { useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Html, Line, OrbitControls, Stars } from "@react-three/drei";
import type { Group, Mesh } from "three";
import type { SceneNode, SceneNodeKind } from "../api/types";

const KIND_COLOR: Record<SceneNodeKind, string> = {
  agent: "#22d3ee",
  mcp: "#a78bfa",
  rag: "#34d399",
};

const KIND_LABEL: Record<SceneNodeKind, string> = {
  agent: "Agente",
  mcp: "MCP",
  rag: "RAG",
};

const HUBS: Record<SceneNodeKind, [number, number, number]> = {
  agent: [3.2, 1.2, 0],
  mcp: [-3.2, -1.2, 1.5],
  rag: [0, -0.4, -3.2],
};

function statusColor(node: SceneNode): string {
  if (node.kind === "agent") {
    const s = (node.status ?? "").toUpperCase();
    if (s === "RUNNING") return "#f59e0b";
    if (s === "ERROR" || s === "FAILED") return "#f43f5e";
    if (s === "SUCCESS" || s === "ACTIVE") return "#22d3ee";
    if (s === "INACTIVE" || s === "IDLE") return "#64748b";
  }
  if (node.kind === "rag") {
    const s = (node.status ?? "").toUpperCase();
    if (s === "PROCESSING" || s === "PENDING") return "#f59e0b";
    if (s === "FAILED") return "#f43f5e";
    if (s === "COMPLETED") return "#34d399";
  }
  return KIND_COLOR[node.kind];
}

function Core() {
  const ref = useRef<Mesh>(null);
  useFrame((_, delta) => {
    if (!ref.current) return;
    ref.current.rotation.y += delta * 0.25;
    ref.current.rotation.x += delta * 0.12;
  });
  return (
    <mesh ref={ref} position={[0, 0, 0]}>
      <icosahedronGeometry args={[0.7, 1]} />
      <meshStandardMaterial
        color="#67e8f9"
        emissive="#06b6d4"
        emissiveIntensity={1.2}
        wireframe
        transparent
        opacity={0.9}
      />
    </mesh>
  );
}

function Hub({
  kind,
  position,
}: {
  kind: SceneNodeKind;
  position: [number, number, number];
}) {
  const ref = useRef<Mesh>(null);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.z = state.clock.elapsedTime * 0.3;
  });
  const color = KIND_COLOR[kind];
  return (
    <group position={position}>
      <mesh ref={ref}>
        <torusGeometry args={[0.45, 0.035, 16, 48]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.8}
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={1.5}
        />
      </mesh>
      <Html center distanceFactor={10} style={{ pointerEvents: "none" }}>
        <div
          style={{
            color,
            fontSize: 10,
            fontFamily: "ui-monospace, SFMono-Regular, monospace",
            letterSpacing: "0.12em",
            textTransform: "uppercase",
            whiteSpace: "nowrap",
            textShadow: "0 0 12px rgba(0,0,0,0.9)",
            transform: "translateY(-18px)",
          }}
        >
          {KIND_LABEL[kind]}
        </div>
      </Html>
    </group>
  );
}

function NodeMesh({
  node,
  selected,
  onSelect,
}: {
  node: SceneNode;
  selected: boolean;
  onSelect: (node: SceneNode) => void;
}) {
  const ref = useRef<Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const color = statusColor(node);
  const baseScale =
    node.kind === "agent" ? 0.28 : node.kind === "mcp" ? 0.24 : 0.2;

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.elapsedTime;
    const pulse = 1 + Math.sin(t * 1.6 + node.position[0]) * 0.06;
    const s = (hovered || selected ? baseScale * 1.35 : baseScale) * pulse;
    ref.current.scale.setScalar(s);
  });

  return (
    <group position={node.position}>
      <mesh
        ref={ref}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(node);
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = "default";
        }}
      >
        {node.kind === "mcp" ? (
          <boxGeometry args={[1, 1, 1]} />
        ) : node.kind === "rag" ? (
          <octahedronGeometry args={[1, 0]} />
        ) : (
          <sphereGeometry args={[1, 20, 20]} />
        )}
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={hovered || selected ? 2 : 1.1}
          roughness={0.25}
          metalness={0.4}
        />
      </mesh>

      {(hovered || selected) && (
        <Html center distanceFactor={9} style={{ pointerEvents: "none" }}>
          <div
            style={{
              background: "rgba(10, 12, 18, 0.92)",
              border: `1px solid ${color}88`,
              color: "#e5e7eb",
              padding: "4px 8px",
              borderRadius: 6,
              fontSize: 11,
              fontFamily: "ui-monospace, SFMono-Regular, monospace",
              whiteSpace: "nowrap",
              transform: "translateY(-22px)",
              boxShadow: `0 0 16px ${color}33`,
            }}
          >
            <span style={{ color, marginRight: 6 }}>
              {KIND_LABEL[node.kind]}
            </span>
            {node.label}
          </div>
        </Html>
      )}
    </group>
  );
}

function Connections({ nodes }: { nodes: SceneNode[] }) {
  const hubLines = useMemo(() => {
    return (Object.keys(HUBS) as SceneNodeKind[]).map((kind) => ({
      kind,
      points: [[0, 0, 0] as [number, number, number], HUBS[kind]],
    }));
  }, []);

  return (
    <group>
      {hubLines.map((l) => (
        <Line
          key={l.kind}
          points={l.points}
          color={KIND_COLOR[l.kind]}
          lineWidth={0.8}
          transparent
          opacity={0.25}
        />
      ))}
      {nodes.map((node) => (
        <Line
          key={node.id}
          points={[HUBS[node.kind], node.position]}
          color={KIND_COLOR[node.kind]}
          lineWidth={0.6}
          transparent
          opacity={0.18}
        />
      ))}
    </group>
  );
}

function SceneContent({
  nodes,
  selectedId,
  onSelect,
}: {
  nodes: SceneNode[];
  selectedId: string | null;
  onSelect: (node: SceneNode) => void;
}) {
  const groupRef = useRef<Group>(null);
  useFrame((_, delta) => {
    if (!groupRef.current) return;
    groupRef.current.rotation.y += delta * 0.03;
  });

  return (
    <>
      <color attach="background" args={["#070a12"]} />
      <fog attach="fog" args={["#070a12", 12, 28]} />
      <ambientLight intensity={0.45} />
      <pointLight position={[6, 6, 6]} intensity={18} color="#7dd3fc" />
      <pointLight position={[-6, -2, -4]} intensity={10} color="#a78bfa" />
      <pointLight position={[0, -4, 6]} intensity={8} color="#34d399" />
      <Stars radius={60} depth={30} count={1200} factor={2} fade speed={0.6} />

      <Core />

      <group ref={groupRef}>
        {(Object.keys(HUBS) as SceneNodeKind[]).map((kind) => (
          <Hub key={kind} kind={kind} position={HUBS[kind]} />
        ))}
        <Connections nodes={nodes} />
        {nodes.map((node) => (
          <NodeMesh
            key={node.id}
            node={node}
            selected={selectedId === node.id}
            onSelect={onSelect}
          />
        ))}
      </group>

      <OrbitControls
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={6}
        maxDistance={22}
      />
    </>
  );
}

export interface EcosystemSceneProps {
  nodes: SceneNode[];
  selectedId: string | null;
  onSelect: (node: SceneNode | null) => void;
}

export function EcosystemScene({
  nodes,
  selectedId,
  onSelect,
}: EcosystemSceneProps) {
  return (
    <div className="h-full w-full overflow-hidden rounded-lg border border-border/60 bg-[#070a12]">
      <Canvas
        camera={{ position: [0, 4.5, 13], fov: 52 }}
        dpr={[1, 1.75]}
        onPointerMissed={() => onSelect(null)}
      >
        <SceneContent
          nodes={nodes}
          selectedId={selectedId}
          onSelect={onSelect}
        />
      </Canvas>
    </div>
  );
}
