import { useState, useRef, useCallback, useEffect } from 'react';
import { Tabs, Card, Statistic, Tag, Typography } from 'antd';
import { PackingPlan, PackingResult } from '../types';
import PackingScene3D from './PackingScene';
import AnimationControls from './AnimationControls';
import PackingReport from './PackingReport';
import StepsList from './StepsList';

const { Text } = Typography;

interface Props {
  plan: PackingPlan;
  header?: React.ReactNode;
}

export default function PlanViewer({ plan, header }: Props) {
  const [activeContainer, setActiveContainer] = useState(0);
  const [currentStep, setCurrentStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);
  const [animatingStep, setAnimatingStep] = useState<number | null>(null);
  const [animationProgress, setAnimationProgress] = useState(0);
  const playRef = useRef(false);

  const activeResult: PackingResult | undefined = plan.results[activeContainer];
  const totalSteps = activeResult?.placements.length ?? 0;

  useEffect(() => {
    setCurrentStep(activeResult?.placements.length ?? 0);
    setPlaying(false);
    playRef.current = false;
    setHighlightedIndex(null);
    setAnimatingStep(null);
  }, [activeContainer, activeResult]);

  const animateStep = useCallback((step: number) => {
    return new Promise<void>((resolve) => {
      setAnimatingStep(step);
      setAnimationProgress(0);
      const start = performance.now();
      const duration = 400;
      const tick = () => {
        const elapsed = performance.now() - start;
        const progress = Math.min(elapsed / duration, 1);
        setAnimationProgress(progress);
        if (progress < 1) {
          requestAnimationFrame(tick);
        } else {
          setAnimatingStep(null);
          resolve();
        }
      };
      requestAnimationFrame(tick);
    });
  }, []);

  const playAnimation = useCallback(async () => {
    playRef.current = true;
    setPlaying(true);
    let step = currentStep;
    while (step < totalSteps && playRef.current) {
      step++;
      setCurrentStep(step);
      await animateStep(step);
      if (!playRef.current) break;
      await new Promise((r) => setTimeout(r, 200));
    }
    setPlaying(false);
    playRef.current = false;
  }, [currentStep, totalSteps, animateStep]);

  const handlePause = () => { playRef.current = false; setPlaying(false); };

  const handleStepForward = async () => {
    if (currentStep < totalSteps) {
      const next = currentStep + 1;
      setCurrentStep(next);
      await animateStep(next);
    }
  };

  const handleStepBackward = () => {
    if (currentStep > 0) setCurrentStep(currentStep - 1);
  };

  const handleReset = () => {
    playRef.current = false;
    setPlaying(false);
    setCurrentStep(0);
  };

  if (!activeResult) return null;

  const containerVol = plan.container.innerLength * plan.container.innerWidth * plan.container.innerHeight;
  const totalUsedVol = plan.results.reduce((s, r) =>
    s + r.placements.reduce((ps, p) => ps + p.placedLength * p.placedWidth * p.placedHeight, 0), 0);

  return (
    <div>
      {header}

      <Card size="small" style={{ marginBottom: 12 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 16 }}>
          <Statistic title="容器数量" value={plan.totalContainers} suffix="个" />
          <Statistic title="总装入" value={plan.totalPlaced} suffix="件" />
          <Statistic
            title="未装入"
            value={plan.totalUnplaced}
            suffix="件"
            valueStyle={{ color: plan.totalUnplaced > 0 ? '#cf1322' : '#3f8600' }}
          />
          <Statistic
            title="平均利用率"
            value={plan.overallUtilization.toFixed(1)}
            suffix="%"
            valueStyle={{ color: plan.overallUtilization > 70 ? '#3f8600' : plan.overallUtilization > 40 ? '#d48806' : '#cf1322' }}
          />
          <Statistic
            title="总体积利用"
            value={((totalUsedVol / (plan.totalContainers * containerVol)) * 100).toFixed(1)}
            suffix="%"
          />
        </div>
        <div style={{ marginTop: 8, fontSize: 13, color: '#666' }}>
          容器：{plan.container.name} ({plan.container.innerLength}×{plan.container.innerWidth}×{plan.container.innerHeight} mm)
          {plan.totalUnplaced === 0 && (
            <Tag color="success" style={{ marginLeft: 12 }}>所有产品已全部装入</Tag>
          )}
        </div>
      </Card>

      {plan.results.length > 1 && (
        <Tabs
          activeKey={String(activeContainer)}
          onChange={(k) => setActiveContainer(Number(k))}
          size="small"
          style={{ marginBottom: 12 }}
          items={plan.results.map((r, i) => ({
            key: String(i),
            label: (
              <span>
                容器 {i + 1}
                <Text type="secondary" style={{ fontSize: 12, marginLeft: 4 }}>
                  ({r.utilization.toFixed(1)}%)
                </Text>
              </span>
            ),
          }))}
        />
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ height: 500 }}>
            <PackingScene3D
              result={activeResult}
              currentStep={currentStep}
              highlightedIndex={highlightedIndex}
              onHighlight={setHighlightedIndex}
              animatingStep={animatingStep}
              animationProgress={animationProgress}
            />
          </div>
          <AnimationControls
            currentStep={currentStep}
            totalSteps={totalSteps}
            playing={playing}
            onPlay={playAnimation}
            onPause={handlePause}
            onStepForward={handleStepForward}
            onStepBackward={handleStepBackward}
            onStepChange={setCurrentStep}
            onReset={handleReset}
          />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, overflow: 'auto', maxHeight: 'calc(100vh - 200px)' }}>
          <Tabs
            size="small"
            items={[
              {
                key: 'report',
                label: '装箱报表',
                children: (
                  <PackingReport
                    result={activeResult}
                    currentStep={currentStep}
                    highlightedIndex={highlightedIndex}
                    onHighlight={setHighlightedIndex}
                  />
                ),
              },
              {
                key: 'steps',
                label: '装箱步骤',
                children: (
                  <StepsList
                    result={activeResult}
                    currentStep={currentStep}
                    highlightedIndex={highlightedIndex}
                    onHighlight={setHighlightedIndex}
                  />
                ),
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
