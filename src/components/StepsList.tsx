import { useEffect, useRef } from 'react';
import { List, Tag } from 'antd';
import { PackingResult } from '../types';

interface Props {
  result: PackingResult;
  currentStep: number;
  highlightedIndex: number | null;
  onHighlight: (index: number | null) => void;
}

export default function StepsList({ result, currentStep, highlightedIndex, onHighlight }: Props) {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (listRef.current && currentStep > 0) {
      const el = listRef.current.querySelector(`[data-step="${currentStep}"]`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [currentStep]);

  return (
    <div ref={listRef} style={{ maxHeight: 400, overflow: 'auto' }}>
      <List
        size="small"
        dataSource={result.placements}
        renderItem={(p, index) => {
          const isCurrent = p.sequence === currentStep;
          const isVisible = p.sequence <= currentStep;
          const isHighlighted = highlightedIndex === index;
          return (
            <List.Item
              data-step={p.sequence}
              style={{
                padding: '6px 12px',
                cursor: 'pointer',
                background: isCurrent ? '#e6f4ff' : isHighlighted ? '#f0f5ff' : 'transparent',
                opacity: isVisible ? 1 : 0.4,
                borderLeft: isCurrent ? '3px solid #1677ff' : '3px solid transparent',
              }}
              onClick={() => onHighlight(isHighlighted ? null : index)}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
                <Tag color={isVisible ? 'blue' : 'default'} style={{ minWidth: 36, textAlign: 'center' }}>
                  {p.sequence}
                </Tag>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.product.code}
                  </div>
                  <div style={{ fontSize: 11, color: '#999' }}>
                    ({p.x}, {p.y}, {p.z}) {p.placedLength}×{p.placedWidth}×{p.placedHeight}
                  </div>
                </div>
              </div>
            </List.Item>
          );
        }}
      />
    </div>
  );
}
