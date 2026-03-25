import { useRef, useState, useMemo } from 'react';
import { Canvas, useFrame, ThreeEvent } from '@react-three/fiber';
import { OrbitControls, Text, Line, Html } from '@react-three/drei';
import * as THREE from 'three';
import { PackingResult, Placement } from '../types';

interface PackingSceneProps {
  result: PackingResult;
  currentStep: number;
  highlightedIndex: number | null;
  onHighlight: (index: number | null) => void;
  animatingStep: number | null;
  animationProgress: number;
}

const SCALE = 0.001; // mm -> meters for Three.js scene

function ContainerBox({ result }: { result: PackingResult }) {
  const { innerLength, innerWidth, innerHeight } = result.container;
  const l = innerLength * SCALE;
  const w = innerWidth * SCALE;
  const h = innerHeight * SCALE;

  const points = useMemo(() => [
    // bottom face
    [0, 0, 0], [l, 0, 0], [l, 0, w], [0, 0, w], [0, 0, 0],
    // up to top
    [0, h, 0], [l, h, 0], [l, 0, 0],
    // top face edges
    [l, h, 0], [l, h, w], [l, 0, w],
    [l, h, w], [0, h, w], [0, 0, w],
    [0, h, w], [0, h, 0],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)), [l, w, h]);

  return <Line points={points} color="#999" lineWidth={1.5} />;
}

function ProductBox({
  placement,
  visible,
  highlighted,
  onHover,
  onClick,
  animating,
  animationProgress,
}: {
  placement: Placement;
  visible: boolean;
  highlighted: boolean;
  onHover: (hovered: boolean) => void;
  onClick: () => void;
  animating: boolean;
  animationProgress: number;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const px = placement.x * SCALE;
  const py = placement.y * SCALE;
  const pz = placement.z * SCALE;
  const pl = placement.placedLength * SCALE;
  const pw = placement.placedWidth * SCALE;
  const ph = placement.placedHeight * SCALE;

  const targetY = py + ph / 2;
  const containerH = placement.y + placement.placedHeight;
  const startY = (containerH + 500) * SCALE;

  let currentY = targetY;
  if (animating) {
    currentY = startY + (targetY - startY) * animationProgress;
  }

  if (!visible && !animating) return null;

  const isHighlighted = highlighted || hovered;

  return (
    <group>
      <mesh
        ref={meshRef}
        position={[px + pl / 2, currentY, pz + pw / 2]}
        onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onClick(); }}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHovered(true); onHover(true); }}
        onPointerOut={() => { setHovered(false); onHover(false); }}
      >
        <boxGeometry args={[pl, ph, pw]} />
        <meshStandardMaterial
          color={placement.product.color}
          transparent
          opacity={isHighlighted ? 0.95 : 0.8}
          emissive={isHighlighted ? placement.product.color : '#000'}
          emissiveIntensity={isHighlighted ? 0.3 : 0}
        />
      </mesh>
      <lineSegments position={[px + pl / 2, currentY, pz + pw / 2]}>
        <edgesGeometry args={[new THREE.BoxGeometry(pl, ph, pw)]} />
        <lineBasicMaterial color={isHighlighted ? '#fff' : '#333'} linewidth={1} />
      </lineSegments>
      {isHighlighted && (
        <Html position={[px + pl / 2, currentY + ph / 2 + 0.1, pz + pw / 2]} center>
          <div style={{
            background: 'rgba(0,0,0,0.85)',
            color: '#fff',
            padding: '8px 12px',
            borderRadius: 6,
            fontSize: 12,
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
          }}>
            <div style={{ fontWeight: 700 }}>{placement.product.code} - {placement.product.name}</div>
            <div>尺寸: {placement.placedLength}×{placement.placedWidth}×{placement.placedHeight} mm</div>
            <div>位置: ({placement.x}, {placement.y}, {placement.z})</div>
          </div>
        </Html>
      )}
    </group>
  );
}

function Scene({ result, currentStep, highlightedIndex, onHighlight, animatingStep, animationProgress }: PackingSceneProps) {
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[10, 10, 5]} intensity={0.8} />
      <ContainerBox result={result} />
      {result.placements.map((p, i) => (
        <ProductBox
          key={i}
          placement={p}
          visible={p.sequence <= currentStep}
          highlighted={highlightedIndex === i}
          onHover={(h) => onHighlight(h ? i : null)}
          onClick={() => onHighlight(highlightedIndex === i ? null : i)}
          animating={animatingStep === p.sequence}
          animationProgress={animationProgress}
        />
      ))}
      <gridHelper
        args={[
          Math.max(result.container.innerLength, result.container.innerWidth) * SCALE * 1.5,
          20,
          '#ddd',
          '#eee',
        ]}
        position={[
          result.container.innerLength * SCALE / 2,
          -0.001,
          result.container.innerWidth * SCALE / 2,
        ]}
      />
      <OrbitControls
        makeDefault
        target={[
          result.container.innerLength * SCALE / 2,
          result.container.innerHeight * SCALE / 2,
          result.container.innerWidth * SCALE / 2,
        ]}
      />
    </>
  );
}

export default function PackingScene3D(props: PackingSceneProps) {
  return (
    <div style={{ width: '100%', height: '100%', minHeight: 400, background: '#f8f9fa', borderRadius: 8 }}>
      <Canvas
        camera={{
          position: [
            props.result.container.innerLength * SCALE * 1.5,
            props.result.container.innerHeight * SCALE * 1.5,
            props.result.container.innerWidth * SCALE * 1.5,
          ],
          fov: 50,
          near: 0.01,
          far: 100,
        }}
      >
        <Scene {...props} />
      </Canvas>
    </div>
  );
}
