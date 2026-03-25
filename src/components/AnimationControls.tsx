import { Button, Slider, Space, Typography } from 'antd';
import {
  PlayCircleOutlined,
  PauseCircleOutlined,
  StepBackwardOutlined,
  StepForwardOutlined,
  FastBackwardOutlined,
} from '@ant-design/icons';

const { Text } = Typography;

interface Props {
  currentStep: number;
  totalSteps: number;
  playing: boolean;
  onPlay: () => void;
  onPause: () => void;
  onStepForward: () => void;
  onStepBackward: () => void;
  onStepChange: (step: number) => void;
  onReset: () => void;
}

export default function AnimationControls({
  currentStep,
  totalSteps,
  playing,
  onPlay,
  onPause,
  onStepForward,
  onStepBackward,
  onStepChange,
  onReset,
}: Props) {
  return (
    <div style={{ padding: '12px 16px', background: '#fff', borderRadius: 8, border: '1px solid #f0f0f0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <Space>
          <Button
            icon={<FastBackwardOutlined />}
            size="small"
            onClick={onReset}
            title="重置"
          />
          <Button
            icon={<StepBackwardOutlined />}
            size="small"
            onClick={onStepBackward}
            disabled={currentStep <= 0}
            title="上一步"
          />
          {playing ? (
            <Button
              icon={<PauseCircleOutlined />}
              type="primary"
              size="small"
              onClick={onPause}
              title="暂停"
            />
          ) : (
            <Button
              icon={<PlayCircleOutlined />}
              type="primary"
              size="small"
              onClick={onPlay}
              disabled={currentStep >= totalSteps}
              title="播放"
            />
          )}
          <Button
            icon={<StepForwardOutlined />}
            size="small"
            onClick={onStepForward}
            disabled={currentStep >= totalSteps}
            title="下一步"
          />
        </Space>
        <Text type="secondary" style={{ marginLeft: 'auto', fontSize: 13 }}>
          第 {currentStep}/{totalSteps} 步
        </Text>
      </div>
      <Slider
        min={0}
        max={totalSteps}
        value={currentStep}
        onChange={onStepChange}
        tooltip={{ formatter: (v) => `第 ${v} 步` }}
      />
    </div>
  );
}
